---
title: "Telegram project activity notifications"
description: "Link Circle projects to Telegram groups and post project + issue activity through a channel-agnostic integration event outbox."
status: in-progress
priority: P2
effort: 6.5d
tags: [feature, backend, frontend, database, api]
blockedBy: []
blocks: []
created: 2026-12-01
---

# Telegram project activity notifications

## Overview

Admin links a project to one or more Telegram groups with a one-time `/link <code>`. Project activity (`ProjectActivity`) and activity of issues in that project (`IssueActivity`) are posted to linked groups according to each link's event filter. Built on a channel-agnostic layer (`integration_events` → `integration_deliveries` → channel adapter) so later channels (Slack, migrated Lark) only add an adapter. Telegram is the first and only adapter in this plan.

## Contract

- **Outcome:** linked groups receive readable, escaped HTML messages with a Circle link for every filtered activity.
- **Constraints:** no lost messages (Postgres outbox written in the activity's transaction); at-least-once with `unique(event_id, subscription_id)` idempotency; bot token only in `telegram-bot-service` env, never logged or stored in DB; workspace/project isolation; one in-flight delivery per subscription so a failing group never delays others; respect Telegram `retry_after`.
- **Non-goals:** migrating Lark onto this layer, digests, @mentions, inbound issue commands, Kafka/RabbitMQ, per-workspace bot tokens.
- **Acceptance:** see Success Criteria.

## Key decisions

| Decision | Choice | Why |
|---|---|---|
| Fan-out timing | In the activity transaction (event row + one delivery row per matching active subscription) | Same durability as a dispatcher, no extra worker/state machine; subscriptions table is generic so adapters stay decoupled. Refines brainstorm's async dispatcher. |
| Transport | Postgres outbox + gRPC claim/ack/fail (Lark pattern) | Proven in `lark-integration.service.ts`; no new infra |
| Ordering / isolation | Claim oldest pending delivery per subscription only when that subscription has none leased | Per-group order, natural per-chat rate limiting, failures isolated |
| Chat binding | One-time code (hashed, 10 min TTL) consumed by bot via `getUpdates` long-polling | No manual chat_id, no public webhook |
| Bot | One shared Circle bot, `TELEGRAM_BOT_TOKEN` env | Telegram has no tenant concept |
| Message rendering | Structured payload snapshot in event; Telegram adapter renders HTML | Payload reusable by future channels |
| Bulk updates | Web sends `X-Circle-Bulk-Operation-Id` on each PATCH of a bulk op; event stores `correlationId`; claim bundles same (subscription, correlationId) after a 5 s quiet window → 1 summary message | Bulk is client-side N×PATCH today (`apps/web/hooks/queries/use-issues-query.ts:132`); header keeps per-issue update semantics unchanged |
| Comments | `issue.commented` wired at comment creation, **default on** | User decision (validation 1) |
| Permissions | Manage = workspace admin + team lead/admin (`canManageTeamRole`) + project lead (`Project.leadId`) | User decision (validation 1) |
| UI location | New project tab `/[orgId]/project/[projectId]/settings` → Integrations section | User decision (validation 1) |

Extension trace (second channel e.g. Slack): stable = `integration_*` tables, publisher, event catalog, claim/ack/fail contract (keyed by `channel`). Changes = new adapter service/renderer + `destination` shape + link flow. Proven by: claim contract filtered by `channel`, tests in phase 2 using a non-telegram channel value.

## Phases

| # | Phase | Status |
|---|-------|--------|
| 1 | [Integration event model and publisher](./phase-01-start.md) | Done |
| 2 | [Delivery contract (gRPC claim/ack/fail, link consume)](./phase-02-delivery-contract.md) | Done |
| 3 | [Subscription management API](./phase-03-subscription-management-api.md) | Done |
| 4 | [telegram-bot-service](./phase-04-telegram-bot-service.md) | Done |
| 5 | [Project settings UI](./phase-05-project-settings-ui.md) | Done |
| 6 | [Verification and docs](./phase-06-verification-and-docs.md) | Done (live bot check open) |

Dependencies: 1 → 2 → 4; 1 → 3 → 5; 6 after all.

## Success Criteria

- [ ] Each filtered activity creates exactly 1 `integration_events` row and 1 delivery per matching active subscription, in the same transaction.
- [ ] Activities of projects without subscriptions create no rows.
- [ ] Transient failures (429/5xx/network) retry; 429 honours `retry_after`.
- [ ] 403 / bot removed marks subscription `needs_config`, visible in UI; its pending deliveries stop.
- [ ] `migrate_to_chat_id` updates the destination and the delivery succeeds on retry.
- [ ] Two projects/workspaces linked to different groups never receive each other's messages (test).
- [ ] Failing group does not delay deliveries to another group (test).
- [ ] Live verification with a real bot and group passes.
- [ ] A bulk update of N issues produces 1 summary message per linked group.
- [ ] Lark assignment flow unchanged (existing specs pass).

## Rollback

Stop `telegram-bot-service`; deliveries stay `pending` for inspection. Disable subscriptions in UI or `UPDATE integration_subscriptions SET status='disabled'`. Migration is additive; down migration drops the four tables. Revoke the bot token via BotFather if exposed.

## Validation Log

### Session 1 — 2026-12-01
**Trigger:** user ran validate before cook
**Questions asked:** 4

#### Verification Results
- **Tier:** Full (6 phases) · **Claims checked:** 24 · **Verified:** 19 | **Failed:** 3 | **Unverified:** 2 → all resolved below
- [Fact] `Project.workspaceId` assumed — FAILED: only `teamId` (`project.entity.ts:21`); resolve via `Team.workspaceId` (`team.entity.ts:48`). Phase 1 fixed.
- [Flow] comments go through `IssueActivity` — FAILED: `IssueComment` at `issues.service.ts:1814` in `em.transactional`. Phase 1 wiring added.
- [Fact] `docs/system-architecture.md`, changelog, roadmap — FAILED: not in `docs/`. Phase 6 targets corrected.
- [Unverified→Verified] project lead field = `Project.leadId` (`project.entity.ts:24`).
- [Unverified→Verified] no project settings surface; tabs = overview/issues/activity.
- [Contract] `ProjectGrpcService` consumers: `libs/common/src/grpc/project-grpc.interface.ts`, `apps/lark-bot-service/src/modules/lark/lark-assignment-worker.ts`; new RPCs are additive → compatible.
- [Flow] bulk update is client-side N×PATCH (`apps/web/hooks/queries/use-issues-query.ts:132`) → correlation header design.

#### Questions & Answers
1. **[Scope]** Comment events? Options: Wire, default off (Recommended) | Drop comments — **Answer:** wire, **default on** (custom).
2. **[Architecture]** UI location? Options: New project Settings tab (Recommended) | Side panel section | Workspace Integrations page — **Answer:** New project Settings tab.
3. **[Risk]** Bulk update floods? Options: Collapse into 1 summary (Recommended) | Send each, accept delay — **Answer:** Collapse into 1 summary.
4. **[Assumptions]** Who manages links? Options: Workspace admin + team lead/admin + project lead (Recommended) | Workspace admin only — **Answer:** Recommended.

#### Confirmed Decisions
- Comments: `issue.commented` default on — user wants full activity.
- UI: `/[orgId]/project/[projectId]/settings` Integrations section.
- Bulk: `X-Circle-Bulk-Operation-Id` → `correlationId` → bundle after 5 s quiet window → 1 summary message.
- Permissions: workspace admin + `canManageTeamRole` + `Project.leadId`.

#### Impact on Phases
- Phase 1: workspace resolution, comment wiring, correlation header (API + web hook), effort 1.5d.
- Phase 2: bundle-shaped claim/ack/fail + quiet window.
- Phase 3: permission fields confirmed.
- Phase 4: summary rendering for bundles.
- Phase 5: new Settings tab route.
- Phase 6: comment + bulk live checks; docs targets corrected.

### Whole-Plan Consistency Sweep
- Files reread: plan.md, phase-01…06
- Decision deltas checked: 6 · Reconciled stale references: 7 · Unresolved contradictions: 0
