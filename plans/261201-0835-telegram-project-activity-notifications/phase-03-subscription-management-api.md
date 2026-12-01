---
phase: 3
title: "Subscription management API"
status: pending
priority: P2
effort: "0.5d"
dependencies: [1]
---

# Phase 3: Subscription management API

## Goal

HTTP endpoints for a project's admins to create link codes and manage that project's Telegram subscriptions.

## Context

- Permission helpers: `apps/project-service/src/modules/access-control.ts` (`canManageWorkspaceRole`, `canManageTeamRole`); project visibility `projects/project-scope.ts`.
- Lark HTTP controller style: `lark-integration/lark-integration.controller.ts`.

## Endpoints (`/projects/:projectId/integrations/telegram`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | List subscriptions (chatTitle, status, eventFilter, lastErrorCode, createdAt) + event catalog with defaults |
| POST | `/link-codes` | Create one-time code (returns plaintext once + expiresAt + bot username from config) |
| PATCH | `/:subscriptionId` | Update `eventFilter` (validated against catalog), `status` active/disabled |
| DELETE | `/:subscriptionId` | Remove subscription (cancel pending deliveries) |

## Files

- Create `apps/project-service/src/modules/integrations/project-telegram-integration.controller.ts`, `project-telegram-integration.service.ts`, `dto/*.dto.ts`.
- Modify `integrations.module.ts`, `app.module.ts` if needed.
- Config: `TELEGRAM_BOT_USERNAME` in project-service config (display only, not secret).

## Rules

- Manage = workspace admin/owner, or lead/admin of the project's team (`canManageTeamRole`, `access-control.ts:18`), or project lead (`Project.leadId`, `project.entity.ts:24`). Read (GET) <!-- Updated: Validation Session 1 - permission confirmed --> = any member who can see the project.
- Every query scoped by `projectId` AND the caller's workspace; subscription id from another project → 404.
- Re-enabling a `needs_config` subscription is allowed (admin re-added bot); next failure flips it back.
- Code format: 8 chars from an unambiguous alphabet; rate limit 10 codes/project/hour.

## Tests

- Permission matrix (member vs admin vs other workspace).
- Cross-project id → 404.
- Filter validation rejects unknown event types.
- Disable cancels pending deliveries.

## Todo

- [x] DTOs + validation
- [x] Service + controller
- [x] Permission + isolation specs
- [x] Swagger/docs annotations per existing pattern
- [x] check-types

## Success Criteria

Admin can create a code and manage subscriptions; non-admins and other workspaces cannot.

## Implementation notes (2026-12-01)

- Files: `project-telegram-integration.controller.ts`, `project-telegram-integration.service.ts`, `dto/update-project-telegram-subscription.dto.ts`; `TELEGRAM_BOT_USERNAME` → `app.telegramBotUsername`.
- Hidden project → 404; visible project without manage rights → 403 (so the UI can show a read-only list).
- Link-code response: `{ code, expiresAt, botUsername, command }`; GET also returns `eventTypes` + `defaultEventFilter` for the UI.
- Evidence: `project-telegram-integration.integration.test.ts` 6/6 (permission matrix, cross-workspace 404, foreign subscription 404, disable cancels backlog, rate limit 429, DTO validation); total integration 21/21.
