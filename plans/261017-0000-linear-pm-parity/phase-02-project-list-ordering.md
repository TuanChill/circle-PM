# Phase 2: Project list ordering

## Context and evidence

- In the authenticated Linear Projects page capture
  (`ev_3919ff1557eb7e1995470bad96c0c7b011b43879d557d53a329e4273bfef1904`),
  the visible list exposes order controls for Name, Priority, Target date,
  Status, Agent, and Health.
- Circle already has persisted project priority, custom project status, and
  project health values. Its Projects ordering only supported Start date,
  Target date, and Title.
- Agent ordering is out of scope (AI feature, see plan non-goals); Circle has no active,
  persisted project-agent field; adding it would be a false data surface.

## Requirements

- Add Priority, Status, and Health to the existing ordering selector.
- Sort by actual project payload values, not fixture/mock catalogs.
- Keep the current ordering values and stored user preference compatible.
- Use deterministic tie-breaking by project name.

## Files

- `apps/web/store/projects-display-store.ts`
- `apps/web/components/common/projects/projects-display-options.tsx`
- `apps/web/components/common/projects/projects.tsx`
- `docs/linear-parity-audit.md`

## Validation

- Web TypeScript check (`pnpm --filter web exec tsc --noEmit -p tsconfig.json`),
  web lint (`pnpm --filter web lint`), and web production build
  (`pnpm --filter web build`) passed.
- Project-service typecheck and lint passed for the related Phase 1 backend
  query change; `git diff --check` passed.
- Unit tests and production/pod browser smoke were not run. No Linear records
  were mutated.

## Todo

- [x] Add project priority, status, and health ordering options.
- [x] Use persisted project values and deterministic project-name tie breaks.
- [x] Pass web typecheck, lint, production build, formatting, and diff checks.
- [x] Record the Agent-sorting limitation because Circle has no persisted
      project-agent field.

## Risk and rollback

- This changes only client-side ordering of already-fetched projects.
- Remove the three selector cases and values to restore the previous ordering
  choices; no stored record or API contract changes are needed.
