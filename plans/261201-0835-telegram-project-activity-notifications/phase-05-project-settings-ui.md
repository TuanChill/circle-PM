---
phase: 5
title: "Project settings UI"
status: pending
priority: P2
effort: "1d"
dependencies: [3]
---

# Phase 5: Project settings UI

## Goal

A "Telegram" section in project settings to connect groups, see their status, edit event filters, disable or remove them.

## Context

- Project routes: `apps/web/app/[orgId]/project/[projectId]/` (overview, issues, activity). No settings surface exists → add a `settings` tab route with an "Integrations" section, following the existing tab/route pattern. <!-- Updated: Validation Session 1 - new Settings tab -->
- Existing integration UI pattern: `components/common/settings/integrations.tsx`, service `services/lark-integration.service.ts` (React Query).
- Rules: shadcn/ui components only (`Button`, `Input`, `Dialog`, `Checkbox`, `Badge`, `Switch`); install missing via `npx shadcn@latest add`.

## Files

- Create `apps/web/services/project-telegram-integration.service.ts`.
- Create `apps/web/components/common/projects/details/project-telegram-integration-section.tsx`, `project-telegram-link-dialog.tsx`, `project-telegram-event-filter.tsx`.
- Create `apps/web/app/[orgId]/project/[projectId]/settings/page.tsx` mounting the section.
- Modify the project tab navigation (where overview/issues/activity tabs are declared) to add "Settings".

## UX

1. "Kết nối Telegram" → dialog shows steps: add `@<bot_username>` to group → send `/link CODE` (copy button) → countdown to expiry. Dialog polls the list every 3 s and closes with success when a new subscription appears.
2. List: chat title, status badge (active / needs config with reason text + "Bật lại" / disabled), event-filter editor (checkbox list grouped Project / Issue, defaults pre-checked), remove with confirm.
3. Non-admins see read-only list; no connect button.
4. States: loading, empty ("Chưa kết nối group nào"), error with retry.

## Todo

- [x] Service + query keys
- [x] Section, link dialog, filter editor
- [x] Permission-aware rendering
- [x] Loading/empty/error states, keyboard + focus
- [x] Playwright smoke (create code shows dialog; list renders) per `apps/web/e2e` pattern
- [x] `pnpm --filter web lint check-types`

## Success Criteria

Admin completes linking without knowing chat_id; status and filter changes persist; checked in browser at desktop and mobile widths.

## Implementation notes (2026-12-01)

- Route `app/[orgId]/project/[projectId]/settings/page.tsx`; "Settings" tab added to `BASE_PROJECT_TABS`.
- Components live in `components/common/projects/settings/` (not `details/`): integrations section, subscription row (switch / re-enable / disconnect with confirm), event filter (Checkbox + Label), link dialog (code, copy, countdown, `t.me/<bot>?startgroup` link, polls every 3s until expiry and closes when a group is linked or re-linked).
- Labels/error copy in `lib/integration-event-labels.ts`; API in `services/project-telegram-integration.service.ts`.
- Non-managers see the list read-only (switch/filter disabled, no Connect/Remove).
- E2E: existing harness (`issue-bulk-e2e-server.ts`) now also serves the Telegram controller with a seeded project + group; `e2e/project-telegram-settings.spec.ts` covers pause, filter edit, link code. Gated page `app/e2e/project-telegram`.
- Evidence: web `tsc` + eslint clean; Playwright 3/3 (2 existing bulk specs + new one).
