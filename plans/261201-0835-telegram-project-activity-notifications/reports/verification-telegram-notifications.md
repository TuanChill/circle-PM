# Verification — Telegram project activity notifications

Date: 2026-12-01. Local only; nothing committed. DB for integration/e2e: throwaway `circle-integration-test-pg` (postgres:17, 127.0.0.1:55432, `circle_test`), random schema per run.

## Automated

| Check | Evidence | Result |
|---|---|---|
| Isolation (workspace/project) | `integration-events…`: "never delivers one project activity to another project or workspace"; `project-telegram-integration…`: "hides projects from members of other workspaces", "rejects subscriptions that belong to another project" | pass |
| Failure isolation | `integration-delivery…`: "keeps delivering to healthy destinations while another one backs off" | pass |
| Transaction safety | `integration-events…`: "commits nothing when the surrounding transaction rolls back" | pass |
| Idempotency (event × subscription unique) | `integration-events…`: "rejects a second delivery for the same event and subscription" | pass |
| Ordering, bulk bundle, migration, removal, link code, retention | `integration-delivery….integration.test.ts` (8) | pass |
| Permissions, filter validation, rate limit | `project-telegram-integration….integration.test.ts` (6) | pass |
| gRPC wire contract (real server+client, camelCase, empty arrays, bools) | `integration-delivery.grpc.integration.test.ts` | pass |
| project-service | `tsc` clean; jest 81 suites / 303; `pnpm test:integration-events` 25/25; `test:issue-persistence` 3/3 | pass |
| telegram-bot-service | `tsc` + swc build clean; jest 4 / 20 (renderer escaping + 4096 visible-length cap, classifier, `/link` parser, client never exposes token); boots without token, `/health` → `configured:false` | pass |
| web | `tsc` + eslint clean; Playwright 3/3 (2 existing bulk specs incl. new bulk header, + `project-telegram-settings.spec.ts`: pause, filter edit, link code dialog, re-link auto-close) | pass |
| Lark regression | lark-bot-service `check-types` + jest 3/3; project-service lark specs 3/3 | pass |
| Compose | `docker compose config` (dev and dev+prod) lists `telegram-bot-service`; prod has no public port | pass |

Not run: repo-wide `pnpm turbo check-types lint test` (per-package runs above instead). CI step for `test:integration-events` not added: CI needs a Postgres service first — left for the owner.

## Code review (code-reviewer agent) — `code-reviewer-telegram-notifications.md`

| Finding | Action |
|---|---|
| H1 publisher auto-flush committed activity before its event (non-transactional callers, e.g. health update) | Fixed: publisher lookups use `flushMode: commit`; regression test "does not flush pending activity changes before the caller commits" (red → green) |
| M1 outages/bad token exhausted 10 attempts → silent loss | Fixed: new `keep_retrying` on `FailIntegrationDelivery`; network/5xx/401/404/429 retry forever, delay ≤ 5 min; unit test |
| M2 400 "not enough rights" etc. failed per message silently | Fixed: classified `disable` → `telegram_no_rights`, group shows Needs attention; UI copy + doc |
| M3 link dialog missed re-link, polled after expiry, stale snapshot | Fixed: fresh refetch snapshot of id+status+updatedAt, polling stops at expiry; e2e covers re-link auto-close |
| L1 lease could pick cancelled delivery / deleted subscription aborted batch | Fixed: lease re-checks `pending` + active subscription, skips otherwise |
| L3 `project.created` unreachable | Removed from catalog, defaults, UI, docs |
| L4 bulk id could hold group back indefinitely | Fixed: bundle released after 60 s max wait; integration test |
| L5 length measured on escaped HTML | Fixed: `visibleLength` (post-parse); unit test |
| L6 replayed `/link` after restart answered "invalid" | Fixed: used code + same group already active for that project → success; integration test |
| L2 ack/fail don't check lease expiry | Not changed: single replica by design; stale ack only possible if lease expired and not re-claimed (then ack is correct anyway) |
| L7 StrictMode double code (dev only), rate-limit count race, migration onto paused link | Not changed; low impact, noted |

## Live (real bot) — pending, needs a BotFather token

Steps in `phase-06-verification-and-docs.md` "Live verification". Not executed: no token in this environment.

## Docs

- New `docs/telegram-bot-setup.md`.
- `docs/service-communication.md`: service list, port row, integration outbox RPC section.
- `turbo.json` `globalEnv`: Telegram env vars + `CIRCLE_WEB_URL`.

## Unresolved

- Live verification with a real bot/group (user action).
- `pnpm install` rewrote `pnpm-lock.yaml` beyond the new importer (playwright 1.64.1 peer entries) because `apps/web/package.json` already declared `@playwright/test ^1.64.1` without a lock entry.
