---
phase: 6
title: "Verification and docs"
status: pending
priority: P2
effort: "1d"
dependencies: [1, 2, 3, 4, 5]
---

# Phase 6: Verification and docs

## Goal

Prove the acceptance criteria end to end, including against a real Telegram bot and group, and document setup/operations.

## Automated checks

- [x] Isolation: projects A (workspace 1) and B (workspace 2) linked to different groups; activity in A produces deliveries only for A's subscription.
- [x] Failure isolation: subscription X returns 429/5xx repeatedly; subscription Y deliveries are still sent on schedule.
- [x] Transaction safety: forced failure after activity persist → no event/delivery rows.
- [x] Idempotency: duplicate fan-out for same (event, subscription) rejected by unique key.
- [x] Lark regression: existing `lark-integration` + `lark-bot-service` specs pass.
- [x] `pnpm turbo check-types lint test` for project-service, telegram-bot-service, web, common.

## Live verification (real bot)

- [ ] Create bot via BotFather; set `TELEGRAM_BOT_TOKEN`; add bot to a test group.
- [ ] Link via UI code → bot replies success → subscription visible.
- [ ] Create issue in project, change status, assign → messages arrive, formatted, links open the right issue/project.
- [ ] Disabled event type → no message.
- [ ] Comment on issue → message (default on).
- [ ] Bulk change status of 20 issues → exactly 1 summary message.
- [ ] Kick bot → subscription `needs_config` in UI; re-add + "Bật lại" → resumes.
- [ ] Convert group to supergroup (enable topics/admin setting) → next message arrives with updated chat id.
- [ ] Stop service, create activity, start service → message delivered (no loss).
- [ ] Logs and `/health` contain no token or message bodies.

## Docs

- Create `docs/telegram-bot-setup.md` (BotFather setup, privacy mode note, env vars, single-replica constraint, linking flow, troubleshooting by `lastErrorCode`).
- Update `docs/service-communication.md` (new RPCs, integration outbox flow, new service). `docs/` has no system-architecture/changelog/roadmap files today; do not create them unless the user asks. <!-- Updated: Validation Session 1 - docs targets corrected -->

## Success Criteria

All checks above ticked with evidence noted in a report under `plans/261201-0835-telegram-project-activity-notifications/reports/`.

## Next steps (out of scope)

Migrate Lark assignment flow onto `integration_*`; digest batching; team/workspace-scoped subscriptions; @mentions via Telegram user linking.

## Implementation notes (2026-12-01)

- Automated checks done; evidence + code-review outcomes in `reports/verification-telegram-notifications.md`.
- Docs: `docs/telegram-bot-setup.md` (new), `docs/service-communication.md`, `turbo.json` globalEnv.
- Review fixes changed the gRPC contract additively (`FailIntegrationDeliveryRequest.keep_retrying = 7`) and removed `project.created` from the event catalog.
- Live verification with a real bot is still open (needs a BotFather token) — left unchecked.
