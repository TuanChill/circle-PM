---
title: 'Phase 7: Views, search, inbox, and intake'
status: todo
---

# Phase 7: Views, search, inbox, and intake

## Overview

Close verified gaps in saved issue/project/initiative views, advanced filters,
display options, favorites, keyboard/command navigation, search, notifications,
inbox state, and request-intake workflows such as Asks or customer requests
when exposed.

## Requirements

- Persist saved view definitions, share scope, filters, layout, grouping, and
  ordering; apply them consistently in counts, lists, and detail headers.
- Match inbox notification lifecycle, snooze, read/unread, subscription, and
  retry/error behavior included in the inventory.
- Do not show failed live queries as empty search or filter option sets.
- Third-party delivery or ingestion requires configured provider contracts and
  credentials; never simulate successful delivery.

## Implementation Steps

1. Scout view/filter/query stores, search/command surfaces, inbox services, and
   intake modules against the evidence ledger.
2. Implement verified gaps through persistence, API authorization, query
   semantics, and UI interactions.
3. Add regression scenarios for filter composition, sharing, notifications,
   retries, and the relevant intake boundary.
4. Run focused tests and local authenticated simulation plus relevant
   type/lint/build/schema checks.
5. Record external-delivery limits as blockers instead of fake successes.

## Todo

- [ ] Complete views/search/inbox/intake code and test scouting.
- [ ] Implement every verified saved-view, navigation, and notification gap.
- [ ] Pass filter, permission, retry, and notification lifecycle regressions.
- [ ] Update audit evidence and provider-specific unknowns.

## Success Criteria

Every accessible view, search, inbox, and intake behavior has evidence, a Circle
mapping, and a passing regression scenario. External delivery is only complete
when verified against its provider contract.

## Risks and safety

Advanced filter serialization, workspace/team sharing, notification fan-out,
and inbound integrations can leak cross-scope data or duplicate records. Keep
server-side scope authoritative and delivery idempotent.

## Next steps

Proceed to the remaining settings and product surfaces after PM navigation and
intake behaviors are complete.
