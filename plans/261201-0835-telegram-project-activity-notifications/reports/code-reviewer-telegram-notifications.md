# Code Review: Telegram project activity notifications

## Scope
- project-service: `modules/integrations/*`, `data-access/integration/*`, `Migration20261201090000.ts`, `issues/issue-integration-events.ts`, publish sites in `issues.service.ts` / `issues.controller.ts` / `projects.service.ts`, `project.proto`, `project-grpc.interface.ts`
- telegram-bot-service: all of `src/`
- web: telegram integration service, event labels, `projects/settings/*.tsx`, settings page, bulk-update header
- Checks run: bot-service `check-types` (pass), bot-service jest 18/18 pass, project-service integration jest specs 10/10 pass. `test:integration-events` NOT run: needs `ISSUE_PERSISTENCE_TEST_DATABASE_URL`.

## Overall
The claim/lease design is sound: claims are serialized per channel, one lease per subscription, link codes are hashed, single-use and row-locked, the token never reaches logs, and HTML is escaped everywhere. The main problem is that MikroORM's default `FlushMode.AUTO` breaks the "event commits with the activity" rule on one path. There are also several lost-or-silent-message cases and one dialog bug.

## High

### H1. Outbox is not atomic for `project.health_update` (MikroORM auto-flush)
- `projects.service.ts:1340` runs `this.em.persist([update, project])`, then `recordActivity`, then `publishIntegrationEvent`.
- `integration-event-publisher.ts:47` runs `em.findOne(Project, { id })`. In MikroORM 7.0.10, `findOne` calls `tryFlush` first (EntityManager.js:672). Because `Project` is in `queuedActions` (from `persist`), `shouldAutoFlush` is true (UnitOfWork.js:263), so the **whole EM flushes right there**: ProjectUpdate, Project and ProjectActivity commit in transaction 1. The IntegrationEvent and IntegrationDelivery are persisted afterwards and commit in transaction 2 (`projects.service.ts:1342`).
- How it fails: if the second flush fails (DB failover, process killed, constraint error), the health update is committed but its notification is lost. This is exactly the case the outbox is meant to prevent. `health_update` is in the default filter.
- The same thing happens on any future path that persists `Project`/`Team`/`Workspace`/`Member`/`IntegrationSubscription` before publishing. The rollback test (`integration-events.integration.test.ts:156`) uses an explicit `transactional`, so it does not cover this.
- Fix: in the publisher, pass `{ flushMode: FlushMode.COMMIT }` to every query. Or wrap `addUpdate` (and the other non-transactional publish callers) in `em.transactional`. Add a test that persists a managed Project before publishing and checks that both writes land in one flush.

## Medium

### M1. Retry budget silently drops messages during long outages, including the "keep queued" token errors
- `integration-delivery-transitions.ts:4,49` with `MAX_DELIVERY_ATTEMPTS = 10`. Backoff adds up to about 85 minutes (10s, 20s, ... 2560s), then the head delivery becomes `failed`.
- `telegram-error-classifier.ts:39-41` says 401/404 "keep messages queued", but they share the same 10-attempt cap. A lease expiring after a worker crash also counts as an attempt (`leaseBundle` increments at claim).
- How it fails: a revoked token or a Telegram or network outage longer than about 1.5h drops the head message of every subscription, then the next one about 85 minutes later, and so on. The subscription stays `active`, so admins are never told.
- Fix: don't count operator or infra errors (401/404/network/5xx) toward the cap (only reschedule), or make the cap time-based, for example "give up after 24h".

### M2. Telegram 400s that are not "chat not found" are dropped per message while the UI shows "Active"
- `telegram-error-classifier.ts:38`. For example, "Bad Request: not enough rights to send text messages to the chat" (bot restricted in the group) is classified as permanent.
- How it fails: every notification for that group fails permanently and is never retried. `lastErrorCode` is only set on deliveries, never on the subscription. Settings shows the group as Active with no problem.
- Fix: treat rights-related 400 descriptions as `disable`, or record `lastErrorCode` on the subscription for permanent failures so the UI can show it.

### M3. Link dialog never auto-closes when an already-known group is re-linked, and polls forever
- `project-telegram-link-dialog.tsx:61,73`: auto-close only fires for a subscription id missing from the snapshot. `consume` (`integration-link-code.service.ts:113-116`) **reactivates the existing row with the same id**. Re-linking a group is exactly the recovery path the UI suggests ("Link the group again" in `integration-event-labels.ts:41`, and paused or needs_config groups).
- How it fails: the user re-links and the group turns active, but the dialog keeps saying "Waiting for the group..." and refetches every 3s (`refetchInterval` at line 54). It keeps polling after the code expires (`secondsLeft === 0`) for as long as the dialog stays open.
- Stale snapshot: `knownIds` comes from cached `integration.data` at open time. If another admin linked a group since the last fetch, the first poll reports it as "Connected X" and closes the dialog, even though the user's code was never used.
- Fix: return the consumed-code result instead, for example a `linkedAt`/`usedAt` for the code the dialog created, or a `GET link-codes/:id` status. Or compare `updatedAt`/status transitions and not just new ids. Stop polling when `secondsLeft === 0`, and refetch before taking the snapshot.

## Low

### L1. Lease is set without re-checking status (claim vs cancel race)
- `integration-delivery.service.ts:265-271`: on the non-bulk path, `[head.id]` is re-fetched by id only, with no `status: 'pending'` filter. The subscription is loaded with `findOneOrFail` (line 280).
- Cancel, disable and remove are not covered by the claim advisory lock. If an admin disables or removes the group between the heads query and `leaseBundle`:
  - (a) A cancelled delivery is still returned and posted to the group the admin just paused.
  - (b) If the subscription was deleted, `findOneOrFail` throws and the **whole claim transaction rolls back**, so every subscription waits one poll cycle.
- If `deliveries` is empty, `Math.max(...[])` gives `-Infinity` for the uint32 `attempts`.
- Fix: filter `status: 'pending'` in the id fetch, use `findOne` and skip on null, and skip empty bundles.

### L2. Ack and fail don't check `lease_until` and update by primary key only
- `integration-delivery.service.ts:306-318` (`findLeased`) and the flush in `acknowledge`/`fail`. A stale worker whose lease expired can still settle a delivery. If a new owner re-leases between the read and the flush, the stale `fail` clears the new owner's lease (`failDelivery` nulls `leaseOwner`/`leaseUntil`), so a third claim can double-send.
- Mostly theoretical with a single replica: total work is at most about 25s against a 60s lease, and the `running` guard prevents overlap. It becomes real if delivery workers are ever scaled out.
- Fix: add `leaseUntil: { $gt: now }` and use a conditional `nativeUpdate ... where lease_owner = ?`.

### L3. `project.created` can never be delivered
- `projects.service.ts:1156`: there is no subscription for a project that is still being created, so the publisher returns 0. Yet it is in `DEFAULT_INTEGRATION_EVENT_FILTER` and shown in the UI. Remove it from the default filter and the UI, or document it as a no-op until workspace or team scopes exist.

### L4. A client-controlled correlation id can hold back a subscription's notifications
- `claimHeadsSql` quiet window (`integration-delivery.service.ts:236-242`). Any project editor can keep re-sending PATCHes with the same `X-Circle-Bulk-Operation-Id` less than 5s apart. That keeps the head blocked, and every other user's notifications for that group wait behind it.
- Bundling also pulls later group members ahead of non-correlated deliveries created in between, so the order changes slightly.
- Fix: cap the wait at, say, 60s from the group's first `created_at`.

### L5. Renderer checks the length of raw HTML
- `telegram-message-renderer.ts:107`: Telegram's 4096 limit applies after entity parsing. Content heavy in `&`, `<` or `>` (titles, comments) escapes 4-5x, so `renderActivityMessage` returns null and the message is permanently failed as `unrenderable_payload`. Truncate the visible text instead of rejecting the message.

### L6. Poller offset is confirmed late
- `telegram-update-poller.ts:138`: handled updates are only confirmed to Telegram on the next `getUpdates`. A restart or shutdown during the 30s long poll replays them. A replayed `/link` gets "This code is invalid or has expired" posted right after the success reply. Possible fix: call `getUpdates` with the advanced offset and `timeout: 0` before shutdown, or keep the last used code per chat and stay silent on a replay.

### L7. Smaller items
- `project-telegram-link-dialog.tsx:59-69`: under React StrictMode (dev), the open effect runs twice and creates 2 link codes per open. Those count toward the 10/hour limit.
- `project-telegram-integration.service.ts:65-80`: the link-code rate limit counts and then inserts without a lock, so concurrent requests can go past 10.
- `integration-delivery.service.ts:144-147` (`updateDestination` duplicate branch): it retires the active old row even when the existing new-chat row is `disabled` or `needs_config`, so the group stops receiving with no signal.

## Verified non-issues
- Token safety: `TelegramApiError` never carries the URL. Fetch errors become `network_error`/`request_aborted`. `errorName` reads `.code`/`.name` only. Health exposes no token.
- HTML injection: every interpolated field goes through `escapeHtml` before tags are added. Truncation happens before escaping. hrefs are prefixed with `webBaseUrl` and built from server-side paths.
- Workspace and project isolation:
  - `findSubscription` is scoped by `scopeId` and `workspaceId`.
  - The publisher filters on `workspaceId`.
  - Soft-deleted projects are hidden by the `deletedAt` filter in `consume` and `resolveAccess`.
  - The response never returns the chat id.
- Claim serialization: `pg_advisory_xact_lock` is held until commit, so a later claim sees the earlier leases.
- Link codes: sha256 hashed, row lock `PESSIMISTIC_WRITE`, single use, TTL enforced.
- Bulk header: the server validates it as a UUID. The APISIX CORS `allow_headers` includes it. `apiClient` merges headers and keeps the Content-Type.
- gRPC follows the same internal-only trust model as the existing assignment-outbox RPCs. Prod compose publishes no service ports.

## Recommended actions
1. Fix H1: make publisher queries use `FlushMode.COMMIT`, or wrap the callers in a transaction, and add a test.
2. Fix M1 and M2 so that outages and restricted groups don't drop messages silently.
3. Fix M3 so the dialog detects reactivation and stops polling once the code expires.
4. Add a `pending` filter and skip-on-missing in `leaseBundle` (L1).

## Unresolved questions
- Will delivery workers ever run with more than one replica, separately from the single-replica poller? If so, L2 becomes Medium.
- Is `project.created` meant to become reachable later (workspace or team scope)?

Status: DONE_WITH_CONCERNS
Summary: One high-severity break of the outbox invariant (MikroORM auto-flush splits the health-update activity from its event), plus medium issues with silent message loss and the link dialog not recognizing re-linked groups.
Concerns/Blockers: DB-backed integration tests could not be run (no test database URL configured).
