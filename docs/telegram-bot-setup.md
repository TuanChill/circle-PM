# Telegram project notifications

Each project can post its activity to one or more Telegram groups. One Circle bot serves every workspace; groups are linked per project with a one-time code, so nobody pastes chat IDs.

## How it works

1. A project activity (or an issue activity in that project) is saved by `project-service`. In the **same transaction** it writes one `integration_events` row and one `integration_deliveries` row for each active Telegram group of that project whose event filter includes the event type. If the activity rolls back, nothing is queued.
2. `telegram-bot-service` claims ready deliveries over gRPC (`ClaimIntegrationDeliveries`), sends them with the Bot API `sendMessage` (HTML, escaped, no link previews), then acknowledges or fails them.
3. Each group receives its messages in order and is isolated: a group that is rate limited or broken never delays other groups.
4. A bulk edit from the issue list (one `X-Circle-Bulk-Operation-Id`) arrives as one summary message per group.

Delivery is at-least-once. A crash between Telegram accepting a message and the acknowledgement can send that message twice.

## Setup

1. In Telegram, talk to [@BotFather](https://t.me/BotFather): `/newbot`, pick a name and a username ending in `bot`. Copy the token.
2. Optional but recommended: in BotFather, keep **Group Privacy** enabled. The bot only needs commands (`/link`) and membership changes, which it receives with privacy mode on.
3. Set the environment (see `.env.example`):

| Variable | Service | Purpose |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | telegram-bot-service | Bot token. Secret: keep it in the deployment secret manager. Never logged or stored in the database. |
| `TELEGRAM_BOT_USERNAME` | project-service | Bot username without `@`, shown in the link dialog. |
| `CIRCLE_WEB_URL` | telegram-bot-service | Public web URL used for links in messages (default `http://localhost:3001`). |
| `TELEGRAM_BOT_SERVICE_APP_PORT` | telegram-bot-service | Health endpoint port (default `3306`). |
| `TELEGRAM_BOT_POLL_INTERVAL_MS` | telegram-bot-service | Delivery claim interval (default `3000`). |

4. Run migrations for `project-service` (`Migration20261201090100` creates the `integration_*` tables), then start `telegram-bot-service`. In production, `deploy.sh` does both; set the variables above in the server's `.env` before deploying.

**Run exactly one replica.** Telegram allows one `getUpdates` consumer per bot; a second instance (or a webhook set on the bot) makes both log `Another getUpdates consumer or a webhook is active` and back off. Delivery itself is safe with several workers, but linking needs one.

Without a token the service still starts and reports `configured: false`; activity keeps queueing and is delivered once a token is set. Sent, failed and cancelled rows are purged after 30 days; pending rows are kept until delivered.

## Linking a group

Allowed for workspace owners/admins, team leads/admins of the project's teams, and the project lead. Other members see the list read-only.

1. Project → **Settings** tab → **Connect group**. A code valid for 10 minutes is shown (`/link ABCD2345`). At most 10 codes per project per hour.
2. Add the bot to the group, then send the command in the group. The bot replies `Connected to <project>`; the dialog closes when the group appears.
3. Expand a group to choose its events. Defaults: project deleted, project update posted, milestone added/completed, issue created, status changed, assignee changed, new comment.

A code works once and only for its project. `/link` sent in a private chat gets instructions instead.

## Health and troubleshooting

`GET /circle/telegram-bot/health` returns worker and poller state only (no token, chat IDs or message text).

Group status in the UI:

| `lastErrorCode` | Meaning | Fix |
|---|---|---|
| `bot_removed`, `telegram_403` | Bot was removed or cannot post | Add the bot back (with permission to send messages), then **Re-enable** |
| `telegram_chat_not_found` | Chat no longer exists | Link the group again |
| `telegram_no_rights` | Bot is in the group but may not post (restricted, read-only, closed topic) | Allow the bot to send messages, then **Re-enable** |
| `telegram_429` | Rate limited | Retries automatically after `retry_after` |
| `telegram_401` | Token invalid/revoked | Fix `TELEGRAM_BOT_TOKEN`; deliveries keep retrying |
| `telegram_network`, `telegram_5xx` | Telegram unreachable | Retries with backoff (10 s doubling, max 5 min), never given up |

Errors that are not about Telegram availability (an unexpected exception in the adapter) are retried with backoff up to 1 h and given up after 10 attempts. A single message Telegram rejects as malformed (`telegram_400`) is skipped; later messages continue.

A group upgraded to a supergroup is followed automatically (`migrate_to_chat_id`). When the bot is removed, the group is marked *Needs attention* and its pending backlog is cancelled so it does not flood the group when re-enabled.

## Data

| Table | Contents |
|---|---|
| `integration_subscriptions` | Project ↔ chat, event filter, status. Unique per channel + project + chat. |
| `integration_events` | One row per published activity: type, actor, rendered summary, link path. |
| `integration_deliveries` | One row per event × subscription: status, attempts, lease, next attempt. |
| `integration_link_codes` | SHA-256 of each code, scope, expiry, used time. Plain codes are never stored. |

The tables are channel-agnostic (`channel = 'telegram'` today), so another chat adapter only needs a new claiming service.
