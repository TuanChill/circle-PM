---
title: 'Phase 6: Teams, cycles, and workflows'
status: todo
---

# Phase 6: Teams, cycles, and workflows

## Overview

Close verified gaps in team membership and settings, issue/project status
workflows and automations, team triage, cycles and rollovers, team-scoped
labels/templates, access controls, and workspace/team interaction boundaries.

## Requirements

- Keep workspace and team membership/role checks consistent across reads and
  mutations; never trust client-supplied scope alone.
- Preserve required status lifecycle categories and team-specific catalogs.
- Match cycle date, cadence, progress, history, rollover, archive, and calendar
  subscription behavior only where included by the feature inventory.
- Ensure all team settings and cycle selectors surface query failures and do not
  fabricate defaults or options.

## Implementation Steps

1. Scout team, member, workflow, cycle, label, and settings owners/tests.
2. Implement mapped behavior gaps and reviewed additive migrations where
   persistence changes are required.
3. Add authorization, lifecycle, date/timezone, rollover, and failure-path
   regressions.
4. Run focused service tests, local authenticated simulations, type/lint/build,
   and migration/schema checks.
5. Update the evidence ledger and retain any provider-dependent unknowns.

## Todo

- [x] Complete team/workflow/cycle code and test scouting (11 cycle specs,
      team permission and status specs present).
- [ ] Implement all verified team, status, cycle, and scope gaps.
- [ ] Pass local lifecycle, authorization, and date-boundary regressions.
- [x] Update audit evidence and unresolved provider dependencies.
- [x] Cycle logic parity (2026-12-01, from the Linear cycle docs and the
      read-only team Cycles settings page): success counts started issues at
      25%; scope/started/completed use estimate points when estimates are on;
      capacity is no longer capped at 100%; the target line is flat on weekends
      and reaches full scope at the end of the last day; auto-add split into
      "Active issues & due date" and "Completed issues" (additive migration,
      old flag backfilled), with a Keep in Active / Move to Backlog choice when
      turning on active issues. Unit, service, and migration up/down checks.
- [x] Follow Linear on the open cycle questions (user decision 2026-12-01):
      completed issues auto-added during a cooldown go to the next cycle (the
      live settings text, newer than the docs); triage and canceled issues are
      never auto-added by due date. Cycle date edits: completed cycles keep
      their dates, a start may not overlap the previous cycle, shortening leaves
      a paused gap, extending into the following cycle shortens it while keeping
      the cooldown, and an extension that would swallow it is rejected.
- [ ] Open: Circle has no UI for editing cycle dates and does not render a
      "Cycles paused"/cooldown gap row in the cycle list (Linear's rendering not
      observed: the reference team has no cooldown).
- [x] Cycle lifecycle actions follow Linear (2026-12-02): manual "Complete
      cycle" (which could drop open issues from cycles) and manual status
      changes are removed; the API rejects status edits. The current cycle gets
      "End cycle today" (ends at the end of today; automation then completes it
      and rolls open issues into the next cycle); "Start cycle today" stays on
      the next cycle. Source: https://linear.app/docs/use-cycles (menu placement
      of "end today" is not documented and was not observed).

## Success Criteria

Every account-accessible team/cycle workflow has mapped evidence and passing
Circle regression coverage, including permission and workspace/team boundaries.

## Risks and safety

Role changes, status deletion, cycle rollover, and workspace migrations can
affect many records. Use validated transitions, explicit authorization, backup
policy, and reversible additive migration design.

## Next steps

Proceed to saved views, navigation/search, inbox, and intake after team/cycle
gaps are closed or blocked by an approved external dependency.
