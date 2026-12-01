---
phase: 1
title: "Integration event model and publisher"
status: pending
priority: P1
effort: "1.5d"
dependencies: []
---

# Phase 1: Integration event model and publisher

## Goal

Every project activity and every activity of an issue that belongs to a project writes, in its own transaction, one channel-agnostic `integration_events` row plus one `integration_deliveries` row per matching active subscription.

## Context

- `ProjectActivity` choke point: `apps/project-service/src/modules/projects/projects.service.ts:339` (`recordActivity`).
- `IssueActivity` writes: `issues.service.ts` (~7 sites: created 1346, title/description/status/priority/estimate/assignment 1485–1600) and `projects.service.ts:1475,1515`. Issue has optional `projectId` (`issue.entity.ts:56`).
- Outbox entity style: `data-access/issue/issue-assignment-outbox.entity.ts`. Latest migration: `Migration20261019120000.ts`.
- Comments live in `IssueComment` (not `IssueActivity`), created at `issues.service.ts:1814` inside `em.transactional` (1790–1822) → publish with `transactionalEm`. `issue.commented` is **default on**. <!-- Updated: Validation Session 1 - comments wired, default on -->
- `Project` has no `workspaceId`: resolve via `Project.teamId` → `Team.workspaceId` (nullable, `team.entity.ts:48`). Subscription already stores `workspaceId`; event `workspaceId` is copied from the subscription. <!-- Updated: Validation Session 1 - workspace resolution -->
- Most write paths commit via a single `em.flush()` (MikroORM wraps flush in a transaction); publisher must `persist` before the flush that writes the activity.

## Files

- Create `apps/project-service/src/data-access/integration/` with entities + repositories:
  - `integration-subscription.entity.ts` — id(uuid v7), workspaceId, scopeType(`project`), scopeId, channel(`telegram`), destination(jsonb `{chatId, chatTitle}`), eventFilter(text[]), status(`active|needs_config|disabled`), lastErrorCode, createdBy, timestamps. Index (scopeType, scopeId, status); unique (channel, scopeType, scopeId, destination->>chatId) via raw SQL in migration.
  - `integration-event.entity.ts` — id, workspaceId, scopeType, scopeId, eventType, actorId, correlationId(nullable uuid, bulk operation), payload(jsonb snapshot), createdAt.
  - `integration-delivery.entity.ts` — id, eventId, subscriptionId, channel, status(`pending|sent|failed|cancelled`), attempts, nextAttemptAt, leaseUntil, leaseOwner, sentAt, lastErrorCode, timestamps. Unique (eventId, subscriptionId) = idempotency key. Index (channel, status, subscriptionId, createdAt).
  - `integration-link-code.entity.ts` — id, codeHash(sha256), workspaceId, scopeType, scopeId, channel, eventFilter, expiresAt, usedAt, createdBy.
  - `index.ts`; register in `data-access/all.entity.ts` and `data-access/index.ts`.
- Create migration `apps/project-service/src/database/migrations/Migration2026120109xxxx.ts` (additive; down drops tables).
- Create `apps/project-service/src/modules/integrations/integration-event-catalog.ts` — event type union + `DEFAULT_EVENT_FILTER` + mapping from `ProjectActivity.event` / `IssueActivity.event` to catalog types.
- Create `apps/project-service/src/modules/integrations/integration-event-publisher.ts` — `publish(em, input)`; module `integrations.module.ts`.
- Modify `projects.service.ts` (`recordActivity` + 2 IssueActivity sites) and `issues.service.ts` IssueActivity sites + comment creation (1814) to call the publisher.
- Modify `issues.controller.ts` PATCH `/issues/:identifier`: read optional `X-Circle-Bulk-Operation-Id` (must be a UUID, else ignored) and pass it to `issuesService.update(...)` as `correlationId` for the publisher. <!-- Updated: Validation Session 1 - bulk correlation -->
- Modify `apps/web/hooks/queries/use-issues-query.ts` (`useBulkUpdateIssues`) and `apps/web/services/issues*.ts` `updateIssue` to send one `crypto.randomUUID()` per bulk op in that header.

## Event catalog (defaults marked ✓)

`project.created`✓, `project.updated`, `project.health_update`✓, `project.milestone_added`✓, `project.milestone_toggled`✓ (completed), `project.milestone_updated`, `project.deleted`✓, `issue.created`✓, `issue.status_changed`✓ (covers closed/completed), `issue.assigned`✓, `issue.priority_changed`, `issue.title_changed`, `issue.description_changed`, `issue.estimate_changed`, `issue.commented`✓. Unknown activity events are skipped (not published).

## Steps

1. Entities + migration; run migration locally.
2. Catalog + mapping (pure functions, unit-tested).
3. Publisher: resolve issue's `projectId`/workspaceId (skip when none); find active subscriptions for (`project`, projectId) whose `eventFilter` contains the type; if none → write nothing; else `em.persist` event + deliveries (no flush; caller's transaction flushes). Payload snapshot: `{projectName, issueIdentifier?, issueTitle?, actorName, summary, url}` built from data already loaded at the call site where possible; publisher batches the extra lookups.
4. Wire call sites; keep each call one line next to the existing activity persist.
5. Ensure all wired paths run inside a transaction/flush that also persists the activity (check `em.transactional` or single `flush`).

## Tests

- Catalog mapping spec.
- Publisher spec: no subscription → 0 rows; filter mismatch → 0; 2 subscriptions → 1 event + 2 deliveries; disabled/needs_config subscription skipped; issue without project skipped; other project's subscription never matched.
- Rollback spec: activity transaction throws → no event/delivery rows.

## Todo

- [x] Entities, repositories, registration
- [x] Migration (up/down) applied locally
- [x] Event catalog + mapping + defaults
- [x] Publisher + module
- [x] Wire ProjectActivity choke point
- [x] Wire IssueActivity sites (issues.service + projects.service)
- [x] Wire comment creation (transactional em)
- [x] Bulk correlation header: controller → service → publisher; web bulk hook sends it
- [x] Unit/integration specs green; `pnpm --filter project-service check-types`

## Success Criteria

Publisher specs pass; existing project-service tests still pass; one activity → 1 event + N deliveries atomically.

## Risks

- Extra query per activity write → indexed lookup on subscriptions; acceptable. Measure on bulk issue update (`issue-bulk-update.integration.test.ts`) and batch subscription lookup per request if needed.
- Bulk updates generating many messages → collapsed via `correlationId` (bundled in phase 2, rendered in phase 4). Non-web clients (MCP server, API) without the header still send per-issue messages; acceptable.
- Comments default on can be chatty in active projects → admins can untick in the filter.

## Implementation notes (2026-12-01)

- Publisher is a plain function `publishIntegrationEvent(em, input)` (no Nest provider), so `IssuesService`/`ProjectsService` constructors are unchanged. `recordActivity` became async; its 13 callers now `await` it.
- No custom repositories for `integration_*` entities (not needed).
- Subscription destination stored as `destinationId`/`destinationName` columns (not jsonb) so the unique key and supergroup migration update are plain column ops.
- Link codes carry no event filter; new subscriptions start from `DEFAULT_INTEGRATION_EVENT_FILTER`.
- Issue-level `milestone` activities from project milestone rename/delete are not published (the project-level milestone event already covers them).
- `issue.assigned` published only when the assignee actually changes (the activity row is still written on every assignee PATCH, as before).
- APISIX dev CORS now allows `X-Circle-Bulk-Operation-Id` (`config/apisix/conf/apisix-dev.yaml`).
- Evidence: `pnpm test:integration-events` 7/7 (local `circle_test` on 55432); jest 80 suites green; project-service + web `tsc` clean; migration diffed against entity metadata (no drift).
