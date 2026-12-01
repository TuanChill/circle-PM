# Phase 1: Project query and multi-team visibility

## Context and evidence

- Linear's Projects page in workspace `Capylabs` was observed through REA at
  `https://linear.app/capylab/projects/all` (Evidence:
  `ev_3919ff1557eb7e1995470bad96c0c7b011b43879d557d53a329e4273bfef1904`). The
  visible project list exposes project status, health/update, priority, lead,
  target date, and issue progress.
- Linear documents that projects may be shared across multiple teams and are
  visible from each team's Projects page:
  [Projects](https://linear.app/docs/projects).
- Circle's project API already returns `teamIds` and supports team-linked
  project queries. The UI was still filtering and grouping by only `teamId`.
- Project overview previously fetched the default capped workspace issue list
  and filtered it client-side; project pages need an uncapped server-scoped
  project issue query.

## Requirements

- Keep workspace grouping under a project's primary team to avoid duplicate
  workspace rows.
- In a team-scoped Projects page, include projects whose `teamIds` contain that
  team even when it is not the primary team.
- Retain the existing API authorization and primary-team semantics.
- Preserve the prior project-overview issue scoping and project issue status
  catalog changes in this phase.

## Files

- `apps/web/components/common/projects/projects.tsx`
- `apps/web/components/common/projects/details/project-overview.tsx`
- `apps/web/components/common/projects/details/project-issues.tsx`
- `apps/web/hooks/queries/use-issue-statuses-query.ts`
- `apps/project-service/src/modules/issues/issues.service.ts`
- `docs/linear-parity-audit.md`

## Validation

- Review completed for the issue service, project overview, project issues,
  status query hook, and Projects page grouping/filtering.
- `git diff --check` passed.
- Web TypeScript check (`pnpm --filter web exec tsc --noEmit -p tsconfig.json`)
  passed.
- Project-service typecheck (`pnpm --filter project-service check-types`) passed.
- Web lint and project-service lint passed with no warnings or errors.
- Web production build passed. Unit tests were not run. No production or pod
  runtime smoke was run.

## Todo

- [x] Scope project issue queries to the full server-side project result.
- [x] Include projects in every linked team while preserving primary-team
      grouping in workspace views.
- [x] Load project issue statuses from all contributing teams.
- [x] Pass documented focused type, lint, build, and diff checks.

## Risk and rollback

- The UI change affects only which already-authorized project rows are shown in
  team-scoped lists. Revert the project list filter/grouping change to restore
  primary-team-only display without changing persisted data or API contracts.
