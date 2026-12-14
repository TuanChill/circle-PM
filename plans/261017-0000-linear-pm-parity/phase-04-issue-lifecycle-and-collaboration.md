---
title: 'Phase 4: Issue lifecycle and collaboration'
status: in-progress
---

# Phase 4: Issue lifecycle and collaboration

## Overview

Close every inventory-backed gap in issue lifecycle and collaboration behavior,
including issue creation/editing, properties, hierarchy, relations, comments,
activity, attachments, bulk actions, and archive/restore where available in the
reference account.

## Requirements

- Implement only behavior in the approved inventory; do not invent product
  decisions to fill missing reference evidence.
- Preserve team/workspace authorization, real persistence, existing public API
  compatibility, and true error states.
- Add regression tests for each changed state transition, validation rule,
  relation boundary, and permission path.
- Never represent failed issue, member, label, project, cycle, or relation
  queries as valid empty catalogs.

## Implementation Steps

1. Scout exact issue UI/service/entity owners and tests from the phase-3 ledger.
2. Implement gaps end-to-end through client, API, authorization, and persistence.
3. Add regression coverage for normal, invalid, unauthorized, cross-team, and
   failure paths that correspond to Linear behavior.
4. Run focused issue tests, authenticated local simulation where applicable,
   and relevant type/lint/build/schema checks.
5. Update the evidence ledger and keep any unverified behavior open.

## Todo

- [x] Scout the shared grouped issue list/board and existing per-issue update
      API against Linear's documented selection and bulk-priority behavior.
- [x] Implement mouse/keyboard selection and bulk priority for grouped issue
      lists and boards using the existing authenticated per-issue update API.
- [x] Add unit coverage for selection/range state, filter pruning, bounded
      requests, and partial failures; web typecheck, lint, and build pass.
- [x] Add multi-select and bulk priority to Circle's issue search results using
      the shared selection state and authenticated per-issue update API. This is
      an inferred Circle workflow; Linear quick-search selection remains
      unverified and is not counted as parity.
- [x] Add bulk status to grouped issue lists and boards using the authenticated
      per-issue update API. Status choices are exposed only when all selected
      issues have the same known team, and are limited to that team's persisted
      workflow statuses. Linear documents bulk field updates after selecting
      issues; Circle's browser interaction itself remains unverified.
- [x] Add bulk assignee and unassign actions to the shared issue toolbar using
      the real per-issue update API. Linear documents bulk assignment for list
      and board selections; Circle exposes all teams in a workspace to its
      workspace members, so the assignee picker and API use workspace membership
      rather than requiring a separate team-membership row. Search-toolbar use
      remains inferred, not counted as Linear parity.
- [x] Run the assignee persistence integration test and browser E2E against the
      dedicated local `circle_test` PostgreSQL container. The persistence suite
      passed 2/2 cases; the Playwright issue-toolbar E2E passed 1/1, verifying
      priority, assignment to a workspace-only member, unassignment, and
      persisted API state. The E2E's local API/web servers and temporary schema
      were removed on exit.
- [x] Add Linear-documented issue highlighting with ArrowUp/ArrowDown and J/K,
      so the focused issue can then be selected with X; unit tests cover
      direction, flattened ordering, empty lists, and list boundaries.
- [x] Add a local persisted authenticated API simulation using the real
      controller, JWT guard, PostgreSQL schema, and issue service. It verifies
      three concurrent priority/status updates and activity rows, plus invalid
      fields, foreign-team status, outsider, and unauthenticated rejection
      without persistence.
- [x] Add browser-level interaction coverage that selects issues in the UI,
      invokes the bulk priority toolbar, and verifies the resulting API state.
      The Playwright-only route and API fixture server are gated from
      production; the server uses a temporary schema in local `circle_test`.
      Run with `pnpm --filter web test:e2e:issue-bulk` after installing
      Chromium with `pnpm --filter web exec playwright install chromium`; the
      same browser test now also verifies bulk assignment and unassignment.
- [x] Send active numeric estimate filters from all-issues, cycle, project, My
      Issues, and member-profile lists to the scoped issue API, so matching
      issues beyond the default 200-item response cap remain discoverable. The
      authenticated PostgreSQL test verifies a match beyond the cap and keeps
      estimate zero distinct from unestimated; browser E2E applies Estimate is
      3, edits the active filter to 0, and verifies persisted results. Web unit
      tests passed 19/19, persistence integration passed 3/3, browser E2E passed
      2/2, and web/backend typechecks passed.
- [ ] Verify whether Linear quick-search results support multi-select and which
      bulk fields it supports; close remaining issue lifecycle/collaboration
      gaps from the inventory. The reference account's quick-search behavior is
      still unknown while REA's CDP attachment is unresolved.
- [x] Update the audit while keeping Linear account behavior unknown until REA
      observation completes.

## Success Criteria

Every in-scope issue feature has a Circle behavior mapped to its evidence and a
passing regression scenario; no issue feature is silently omitted or backed by
fake data.

## Risks and safety

Issue relations and nested team scope can expose or mutate records across teams;
validate authorization at both query and persistence boundaries. Schema changes
must use additive, reviewed migrations and retain existing history.

## Next steps

Proceed to project and initiative workflows after all issue-ledger gaps are
closed or explicitly blocked by a user decision.
- [x] Add observed issue display parity: grouping by status type, label, and
      parent issue; ordering by manual, status, assignee, estimate, and due date
      (missing values last). Unit tests plus a Playwright regroup/reorder case.
- [x] Persist and apply personal auto-assign preferences (on create, on move
      into started) with unit, PostgreSQL API, and settings UI coverage.
- [x] Issue timestamps (2026-12-01): persisted `statusChangedAt` (set on
      create and status change, backfilled from the latest status activity),
      `updatedAt`/`statusChangedAt` in the API, Updated and Time in status
      ordering and display properties. PostgreSQL API, migration, and unit tests.
- [x] Cycle grouping (chronological, "No cycle" last) with unit coverage.
- [x] Make a copy (observed 2026-12-01: opens a prefilled new-issue composer
      titled "<title> (copy)" with status, priority, assignee, project, labels,
      and cycle; saved with "Save copy"). Description, estimate, due date,
      milestone, and parent are copied by inference. Context menu and issue
      header menu; unit tests plus local browser save check.
- [ ] Open (needs decision/evidence): row sub-grouping, link-count ordering,
      creator/PR properties, remind me, description history, convert to, and
      copying with "Include sub-issues" (documented; not observed because the
      sampled issue had no sub-issues). (Agent grouping and run loop are AI
      features and out of scope.) See `docs/linear-parity-audit.md` › Account observation and gap ledger (2026-12-01).
- [ ] Linear quick-search multi-select remains unobserved (not reproduced in
      the read-only session).
