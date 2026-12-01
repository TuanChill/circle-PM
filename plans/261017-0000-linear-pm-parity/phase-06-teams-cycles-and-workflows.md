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

- [ ] Complete team/workflow/cycle code and test scouting.
- [ ] Implement all verified team, status, cycle, and scope gaps.
- [ ] Pass local lifecycle, authorization, and date-boundary regressions.
- [ ] Update audit evidence and unresolved provider dependencies.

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
