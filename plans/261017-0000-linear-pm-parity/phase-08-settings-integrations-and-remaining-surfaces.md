---
title: 'Phase 8: Settings, integrations, and remaining surfaces'
status: todo
---

# Phase 8: Settings, integrations, and remaining surfaces

## Overview

After PM workflows, inventory and close all remaining user-facing Linear feature
gaps accessible to the reference account, including workspace/team settings,
documents and document templates, releases/changelog, reviews, Asks/customer
requests, Insights, desktop/mobile clients,
integrations/importers/data portability, profile, and administration/security
where exposed. AI features (agents, AI settings, coding sessions, loops) are
out of scope; see the plan non-goals.

## Requirements

- Every included surface must first appear in the evidence inventory; do not add
  unrelated product features.
- Preserve role gates, sensitive settings, account/workspace scope, and
  provider-specific authentication boundaries.
- Do not write credentials, private keys, tokens, or personal Linear data into
  repository files or logs.
- External integration setup/delivery must be separately authorized and
  verified; code-level mocks cannot count as provider parity.

## Implementation Steps

1. Use per-surface scout passes after phases 3–7 define the exact accessible
   behavior and current Circle owner files.
2. Implement only the observed/documented gaps, with explicit local persistence
   and authorization boundaries.
3. Add feature-level tests and sandbox/provider contract tests where available.
4. Validate settings and integration failures, revocation, and no-credential
   paths without production mutations.
5. Update the audit and retain user-required external dependencies as open.

## Todo

- [x] Scout every remaining account-accessible surface and its Circle owner.
- [ ] Implement all verified remaining product behavior gaps.
- [ ] Pass permission, provider-boundary, and error/revocation regressions.
- [x] Record any credential-gated or inaccessible behavior as unresolved.

## Success Criteria

No account-accessible Linear surface is omitted from the evidence inventory; all
in-scope gaps are implemented and verified or are explicitly awaiting a user
decision that prevents parity completion.

## Risks and safety

Administration, connected accounts, and third-party
integrations have elevated security and external-side-effect risks. Use local or
provider sandboxes and never expose secret values.

## Next steps

Once all feature phases are complete, run the finite parity matrix and reconcile
every item before closing the plan.
