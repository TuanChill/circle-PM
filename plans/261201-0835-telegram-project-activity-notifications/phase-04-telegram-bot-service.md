---
phase: 4
title: "telegram-bot-service"
status: pending
priority: P1
effort: "1.5d"
dependencies: [2]
---

# Phase 4: telegram-bot-service

## Goal

New NestJS app that sends claimed deliveries to Telegram and handles inbound `/link`, bot removal and supergroup migration via long-polling.

## Context

- Copy structure (not code paths) from `apps/lark-bot-service/` (`main.ts`, `config/app.config.ts`, `modules/app.module.ts`, `health/health.controller.ts`, worker in `lark/lark-assignment-worker.ts`).
- Registration places: `docker-compose.yml`, `docker-compose.prod.yml`, `pnpm-workspace.yaml` (check globs), `docs/service-communication.md`.
- Client: plain `fetch` to `https://api.telegram.org/bot<token>/<method>` (Node ≥20). Avoid an SDK unless the implementer finds a strong reason; confirm current Bot API fields via docs (`sendMessage`, `getUpdates`, `ResponseParameters.retry_after`, `migrate_to_chat_id`, `my_chat_member`).

## Files (under `apps/telegram-bot-service/`)

- `package.json`, `nest-cli.json`, `tsconfig*.json`, `.env.example` (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_POLL_INTERVAL_MS`, `TELEGRAM_BOT_SERVICE_APP_PORT=3306`, `CIRCLE_WEB_URL`).
- `src/main.ts`, `src/config/app.config.ts`, `src/modules/app.module.ts`, `src/modules/health/health.controller.ts`.
- `src/modules/telegram/telegram-api-client.ts` — `call(method, body)`; returns typed result or throws `TelegramApiError{status, errorCode, description, retryAfter, migrateToChatId}`; token never appears in errors/logs (redact URL).
- `src/modules/telegram/telegram-message-renderer.ts` — bundle → HTML; escape `& < >` (and `"` in attributes); ≤ 4096 chars; link via `<a href>`. Single item → normal message. Multi-item bundle → summary ("<actor> đã cập nhật N issue trong <project>", grouped by change type, first 10 identifiers + "và X issue khác"). <!-- Updated: Validation Session 1 - bulk summary rendering -->
- `src/modules/telegram/telegram-delivery-worker.ts` — poll/claim (batch 10, lease 60 s), send, ack/fail.
- `src/modules/telegram/telegram-error-classifier.ts` — maps errors to fail RPC args.
- `src/modules/telegram/telegram-update-poller.ts` — `getUpdates` long-poll (timeout 30 s, `allowed_updates: ["message","my_chat_member"]`), persisted offset handling.
- `src/modules/telegram/telegram-link-command.ts` — parse `/link CODE` and `/link@BotName CODE`; reply in group.
- Specs for renderer, classifier, link parser.

## Error mapping

| Telegram response | Action |
|---|---|
| 429 | fail retryable, `retryAfterSeconds = retry_after` |
| 400 with `migrate_to_chat_id` | `UpdateIntegrationDestination`, then fail retryable with 0 delay |
| 403 (kicked / not member), 400 chat not found | fail `disableSubscription=true` |
| other 400 (bad HTML etc.) | fail non-retryable (log error code only) |
| 5xx / network / timeout | fail retryable |

## Inbound handling

- `/link CODE` → `ConsumeIntegrationLinkCode`; reply "Đã kết nối với project <name>" or a generic "Mã không hợp lệ hoặc đã hết hạn". Only accept from group/supergroup chats.
- `my_chat_member` with new status `left`/`kicked` → `MarkIntegrationDestinationRemoved`.
- Message with `migrate_to_chat_id` → `UpdateIntegrationDestination`.
- Offset: process then advance `offset = last update_id + 1`; on restart Telegram re-delivers unconfirmed updates (link consume is idempotent by `usedAt`).

## Constraints

- `getUpdates` allows one consumer per bot: run exactly 1 replica (document; set `replicas: 1` in compose). Sender worker is lease-safe for multiple replicas but share the process for simplicity.
- Health endpoint reports last poll/claim success and last error code (no payloads).

## Todo

- [x] Scaffold app + workspace/compose registration
- [x] API client with redaction
- [x] Renderer + escaping spec
- [x] Error classifier + spec
- [x] Delivery worker
- [x] Update poller + link command + spec
- [x] Health endpoint
- [x] `pnpm --filter telegram-bot-service check-types build test`

## Success Criteria

Service builds; specs pass; against a real bot, a pending delivery is sent and acked; `/link` creates a subscription.

## Security

Token only from env; never in DB, logs, health, or error messages. Inbound `/link` cannot target a project without a valid code. Message content is escaped user data only.

## Implementation notes (2026-12-01)

- No SDK: `fetch` client (`telegram-api-client.ts`) with timeout, token only in the request URL; errors carry status/description/parameters only.
- Messages are English (activity summaries are English throughout Circle); `link_preview_options.is_disabled` keeps groups tidy.
- `/link` in a private chat gets setup instructions; `/link@OtherBot` is ignored.
- A failing update is retried up to 5 times, then skipped so the queue keeps moving.
- Without `TELEGRAM_BOT_TOKEN` the service boots and `/circle/telegram-bot/health` reports `configured: false` (verified locally).
- Registered in `docker-compose.yml` (single instance), `docker-compose.prod.yml` (no public port), `.env.example`.
- Evidence: jest 4 suites / 18 tests; `tsc` + swc build clean; gRPC wire contract test (`integration-delivery.grpc.integration.test.ts`) 1/1 over a real gRPC server/client.
- Live send against a real bot is tracked in phase 6.
