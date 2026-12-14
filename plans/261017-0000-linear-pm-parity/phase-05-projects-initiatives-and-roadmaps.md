---
title: 'Phase 5: Projects, initiatives, and roadmaps'
status: in-progress
---

# Phase 5: Projects, initiatives, and roadmaps

## Overview

Close inventory-backed behavior gaps across project and initiative lifecycle,
roadmap views, milestones, project dependencies, progress/health, updates,
templates, cross-team membership, and project/initiative relationships. Phases
1–2 remain completed and are not reimplemented.

## Context and evidence

- [Linear's initiative documentation](https://linear.app/docs/initiatives) and
  [sub-initiative documentation](https://linear.app/docs/sub-initiatives) now
  document nested initiatives up to five levels, multiple parents, inherited
  project visibility/rollups, and parent context when grouping/filtering.
  Sub-initiatives are documented as Enterprise-only; whether the reference
  account is entitled remains unknown until observed through REA.
- Current Circle initiative records have no parent-child relationship or nested
  project rollup. Existing project links remain workspace-scoped and initiative
  reads currently include only directly linked projects.

## Hierarchy design decision

Store parent-child links in a dedicated relational edge table. A single
`parentInitiativeId` cannot represent the documented multiple-parent behavior;
JSON parent arrays would weaken referential integrity and make recursive scope
checks harder. Enforce same-workspace edges, no self-links/cycles, and the
five-level maximum at the service transaction boundary. Parent project views
must expose both directly owned projects and a deduplicated descendant rollup;
never mutate a child's project links merely to compute its parent's view.

## Requirements

- Preserve project primary-team and multi-team membership semantics, custom
  status catalogs, persisted health/priority, and complete scoped issue queries.
- Match supported list, board, and timeline behavior including filtering,
  grouping, sorting, date handling, dependency lines, and empty/error states.
- Project dependencies are directed end-to-start relationships. Classify date
  conflicts only from persisted blocker-end and dependent-start dates; keep
  missing predicted-end behavior unknown rather than inventing a date.
- Keep update author permissions, rich text, history, and latest-health behavior
  consistent with verified Linear evidence.
- Project and initiative template operations must validate references and clone
  atomically with real persisted records.
- Initiative hierarchy supports multiple parents and up to five levels,
  workspace-scoped relationships, cycle-safe add/remove, nested visibility,
  direct-vs-rolled-up project counts, and deduplicated project rollups. Keep the
  account's Enterprise entitlement unverified until observed.

## Implementation Steps

1. Scout project/initiative pages, services, entities, and tests against the
   evidence ledger; retain already-completed phase-1/2 work.
2. Implement each verified lifecycle, display, relationship, and template gap
   end-to-end.
3. Add focused regression and authenticated local simulation coverage for
   multi-team and workspace boundaries.
4. Run relevant type, lint, build, migration/schema, and test gates locally.
5. Update the audit with evidence and remaining unknowns.

## Todo

- [x] Complete project/initiative-specific code and test scouting.
- [x] Persist project dependencies with same-workspace/access validation,
      idempotent creation, scoped reads, and privacy-preserving deletion.
- [x] Expose blocked-by/blocking relations in project overview/properties and
      date-anchored timeline links with conflict state and remove action.
- [x] Allow one team-scoped project template to be marked as that team's
      default and preselect it for project creation, with blank/explicit
      template overrides still available. Auto-selection semantics are inferred;
      account-level behavior remains unverified.
- [x] Run local PostgreSQL API persistence tests for project-template rollback
      and project dependencies (1/1 each). The dependency test now removes its
      UUID schema during teardown; no temporary schemas remain after a run.
- [x] Complete the project milestone lifecycle: descriptions, edit/delete/date
      changes, stable reordering, and consistent project-scoped issue references
      through authenticated APIs and the detail UI.
- [ ] Finish issue-to-milestone workflows: create/edit selection, milestone
      filtering and grouping in project views, and quick filters from project
      and issue details.
- [ ] Implement documented milestone progress/focus and milestone-to-project
      conversion, keeping undocumented progress calculations explicitly
      inferred or unknown until stronger reference evidence exists.
- [ ] Add initiative parent/sub-initiative hierarchy with project rollups,
      nested visibility, and scoped mutations.
- [ ] Implement remaining verified roadmap, initiative, template, lifecycle,
      and update gaps; leave provider-backed reminders/delivery open until their
      provider contracts are available.
- [x] Pass migration/schema and authenticated local multi-team workflow checks.
- [x] Update the audit with dependency implementation and keep REA/account
      behavior explicitly unknown.

## Success Criteria

All account-accessible project and initiative workflows are mapped to Circle
behavior and regression scenarios; project list/detail workflows use real,
correctly scoped persisted data and all verification gates pass.

## Risks and safety

Cross-team project visibility, project health derivation, milestone remapping,
and archive semantics can create misleading or unauthorized views. Validate
both server scope and client rendering; never infer health from missing data.

## Next steps

Proceed to teams and cycles after this phase's evidence-backed gap set passes.
- [x] Milestone lifecycle regression suite (8 specs); reorder now rejects
      duplicate milestone ids.
- [x] Observed project display parity: grouping by lead, member, status,
      status type, priority, label, health; Start date property.
- [x] Project Created/Updated/Completed display properties (2026-12-01):
      persisted `completedAt` (stamped on entering a completed status, cleared
      on reopen, backfilled from `updated_at`), API timestamps, unit and
      PostgreSQL API tests. Linear's observed project orderings do not include
      these dates, so no ordering was added.
- [ ] Open: project date-bucket grouping, sub-grouping, manual ordering,
      progress breakdown, Slack channel,
      milestone-to-project conversion (not observed or documented in the
      reference session). Initiative hierarchy remains documentation-only on the
      Free plan. See `docs/linear-parity-audit.md` › Account observation and gap ledger (2026-12-01).
