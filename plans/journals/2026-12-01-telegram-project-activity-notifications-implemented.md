---
title: Telegram project activity notifications implemented
date: 2026-12-01
summary: "Integration outbox + telegram-bot-service + project Settings tab; review found an auto-flush outbox break, fixed"
---

# Telegram project activity notifications implemented

## What happened
Implemented plan 261201-0835 end to end: channel-agnostic `integration_*` tables in project-service, events written with project/issue activity, six gRPC RPCs, new `telegram-bot-service` (fetch client, getUpdates poller for `/link`, delivery worker), project Settings tab with link dialog, docs.

## Root causes worth remembering
- MikroORM default FlushMode.AUTO: a `findOne` on an entity type with pending changes flushes. The publisher's lookups committed the caller's activity (health update path, no explicit transaction) before the event existed — an outbox break the rollback test missed because it wrapped everything in `transactional`. Fix: publisher queries use flushMode commit; regression test persists a dirty Project and asserts nothing reached the DB.
- Jest specs mock `@mikro-orm/core`, so enum values (`FlushMode.COMMIT`) are undefined at import time; use the literal `'commit'` with a type-only import.
- Telegram limits count text after HTML parsing; measure visible length, not escaped HTML.
- A fixed attempt cap loses messages during outages/bad token. Split failures: destination faults count attempts; adapter/Telegram outages (`keep_retrying`) retry forever with ≤5 min delay.

## Decisions
- Re-linking an existing group reactivates the same subscription; UI detects it by status+updatedAt snapshot, not new id.
- Replayed `/link` (bot restart before update confirm) succeeds when that group is already active for the code's project — no schema change.
- `project.created` dropped from the catalog: no group can exist at creation.

## Next steps
Live verification with a real BotFather token; CI job for `test:integration-events` (needs Postgres service); nothing committed — main still carries unrelated uncommitted work.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
