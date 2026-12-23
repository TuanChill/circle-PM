---
title: Fix board moves that were lost or shown late
date: 2026-12-23
summary: Board columns now handle drops that land on a card, and moved cards appear in the new column before the server answers.
---

# Fix board moves that were lost or shown late

## What happened
Dropping an issue on top of another card sent no update, so the card returned to its old column. Each card registered as a drop target without a handler, and since `cbb26c0` the column skips drops already claimed by a nested target. Drops on empty column space were saved, but the card only moved after the PATCH and a list refetch, because the optimistic update went to the legacy Zustand store while the board renders React Query lists. Dropping on "No project" sent an empty update.

## Decision
Cards are no longer drop targets. `issues-store.updateIssue` updates the cached issue lists immediately, rolls back only the changed fields on failure, and refetches once the last pending update settles. A present `project` key with an undefined value clears the project.

## Next steps
The Playwright specs, including `issue-board-drag.spec.ts`, passed locally against Chrome.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
