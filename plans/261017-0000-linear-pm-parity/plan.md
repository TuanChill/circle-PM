---
title: 'Reach verified Linear behavioral parity in Circle'
description: 'Inventory every Linear feature available to the reference account, then close and verify Circle behavior gaps with PM workflows first.'
status: in-progress
priority: P1
effort: ongoing
tags: [feature, project-management, parity, reverse-engineering]
created: 2026-10-17
---

# Reach verified Linear behavioral parity in Circle

## Intended outcome

Make Circle behaviorally equivalent to every user-facing Linear feature
available in the reference account, starting with PM workflows and then
covering the remaining visible product surfaces. Every claim must be supported
by Linear evidence, a corresponding Circle behavior, and repeatable local
verification; visual resemblance alone is not parity.

## Scope and constraints

- Cover every user-facing Linear feature accessible to the reference account;
  do not silently exclude modules because Circle already has a similarly named
  screen.
- Prioritize issues, projects, teams, cycles, initiatives, views, inbox,
  templates, relations, comments/updates, labels, and their settings, then
  inventory and close the remaining visible Linear product gaps.
- The remaining-surface inventory includes documented product areas such as
  Insights, Asks/customer requests, mobile behavior, documents, releases,
  reviews, changelog, integrations, and administration whenever they are
  available to the reference account.
- Non-goal (decided 2026-12-01): AI features — Linear Agent, AI/agent settings,
  agent personalization, coding sessions, loops/run loop, and agent grouping or
  ordering. Circle keeps only project-management parity; AI routes stay hidden
  and existing backend modules are left in place.
- Use REA and official Linear documentation as read-only behavioral references.
  Do not create, edit, or delete Linear records, and do not copy private member
  data into plans or reports.
- Different internal implementations are acceptable only when observable
  behavior is equivalent. Do not copy Linear source code, brand assets, or
  proprietary artwork.
- Preserve Circle's existing API, authorization, persistence, and workspace/team
  contracts unless evidence requires a scoped change. Never use mock/fallback
  data to represent live PM state.
- No production/pod browser or API smoke and no deployment; verify locally and
  through CI. Do not weaken, skip, or delete tests to satisfy parity criteria.
- Mark undocumented, inaccessible, or unverified behavior as unknown; it cannot
  count as parity. Stop for a user decision when resolving it requires an
  outcome change, external credentials, or a reference-data mutation.

## Acceptance criteria

- A feature inventory covers every user-facing Linear surface and workflow
  accessible to the reference account, with evidence type, limits, Circle
  mapping, and a concrete parity scenario for each item.
- Every inventory item is implemented and has passing regression coverage or a
  documented user-approved resolution; no unresolved or unknown item is marked
  complete.
- Each phase passes its focused tests and relevant type, lint, build, and
  migration/schema checks without weakening existing quality gates.
- The local authenticated simulation and final parity matrix cover real
  persistence, permissions, validation, state transitions, empty/error paths,
  and cross-team/workspace boundaries for the scoped workflows.
- The audit keeps observed, documented, inferred, and unknown behavior
  separate and contains no copied private Linear workspace data.

## Phases

| #   | Phase                                                                                                        | Status      |
| --- | ------------------------------------------------------------------------------------------------------------ | ----------- |
| 1   | [Project query and multi-team visibility](./phase-01-project-query-and-team-visibility.md)                   | Complete    |
| 2   | [Project list ordering](./phase-02-project-list-ordering.md)                                                 | Complete    |
| 3   | [Linear product-surface inventory](./phase-03-linear-product-surface-inventory.md)                           | Complete    |
| 4   | [Issue lifecycle and collaboration](./phase-04-issue-lifecycle-and-collaboration.md)                         | In Progress |
| 5   | [Projects, initiatives, and roadmaps](./phase-05-projects-initiatives-and-roadmaps.md)                       | In Progress |
| 6   | [Teams, cycles, and workflows](./phase-06-teams-cycles-and-workflows.md)                                     | In Progress |
| 7   | [Views, search, inbox, and intake](./phase-07-views-search-inbox-and-intake.md)                              | In Progress |
| 8   | [Settings, integrations, and remaining surfaces](./phase-08-settings-integrations-and-remaining-surfaces.md) | In Progress |
| 9   | [Behavior parity evaluation and closure](./phase-09-behavior-parity-evaluation-and-closure.md)               | In Progress |

## Contract traceability

| Phase(s) | Contract items                                           | Acceptance signals                                                                  | Facts, assumptions, prerequisites, and decisions                                                                                                                                             |
| -------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3        | Inventory every account-visible feature and its behavior | Every surface has evidence, a Circle mapping, and a scenario or an explicit unknown | Fact: REA passively captured Projects and the exact `linear.app` origin was allowed (`disallowed_origin: 0`). The previous `target_not_allowed` was caused by the default service-worker guard being unverifiable, not by origin denial; local REA source and compiled output now report `service_worker_guard_unverified`, while retaining real origin denials. Focused tests pass (94/94), `npm run compile` succeeds, and `npm run check:fast` succeeds. A same-page scenario with service workers allowed reaches Playwright's CDP attach but times out before any action (~15.1s). Chrome 155 was observed; a raw WebSocket `Browser.getVersion` call succeeded while Playwright's handshake did not. This resembles the documented Playwright issue for Chrome 144+ remote debugging, but the exact cause is not proven because the observed endpoint also exposed HTTP discovery. The current loopback endpoint is now unreachable, so live retry is pending. Do not widen origin validation, weaken the global service-worker default, or alter other tabs. No Linear writes are approved. |
| 4–7      | Complete PM workflows first                              | Every mapped PM gap has real behavior and regression coverage                       | Fact: Circle already has routes and service modules for issues, projects, teams, cycles, initiatives, views, and inbox. Assumption: the account's product surfaces define the reference set. |
| 8        | Close remaining account-visible product gaps             | No visible module is silently omitted; external dependencies are explicit           | Official Linear docs enumerate additional areas. Provider credentials and inaccessible plan features remain unknown until observed; no secret values are requested or stored.                |
| 9        | Prove parity and report residuals                        | Full local gates and matrix reconciliation pass; unknowns are not called complete   | Fact: repo policy limits runtime verification to local/CI. No production/pod smoke or deployment is allowed in this plan.                                                                    |

## Dependencies

- Authenticated Linear session exposed to REA through loopback CDP. The user
  authorized read-only navigation within `https://linear.app` through REA
  controlled scenarios; use `environment.service_workers: "allow"` per
  scenario when the default blocker cannot verify its hook. The current CDP
  endpoint is unreachable; retry after it is available and confirm the REA MCP
  process is running the rebuilt local runtime. Do not mutate Linear records,
  widen the exact origin, or weaken REA's global default guard.
- Circle source of truth: `docs/linear-parity-audit.md`, `docs/project-statuses.md`,
  the web routes, service modules, and their tests.
- Linear source of truth: current authenticated product behavior plus official
  docs, including [Linear Docs](https://linear.app/docs), [Features](https://linear.app/features),
  [Teams](https://linear.app/docs/teams), [Issues](https://linear.app/docs/creating-issues),
  [Display options](https://linear.app/docs/display-options), and [Custom Views](https://linear.app/docs/custom-views).

<!-- slug: linear-pm-parity -->
