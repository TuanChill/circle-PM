---
phase: 2
title: "Delivery contract (gRPC claim/ack/fail, link consume)"
status: pending
priority: P1
effort: "1d"
dependencies: [1]
---

# Phase 2: Delivery contract

## Goal

Expose a channel-keyed internal gRPC contract that adapters use to claim, acknowledge and fail deliveries, consume link codes, and report destination changes.

## Context

- Pattern to mirror: `apps/project-service/src/modules/lark-integration/lark-integration.grpc.controller.ts`, `lark-integration.service.ts:196-307`, `assignment-delivery.ts` (pure status transitions).
- Contracts: `libs/common/src/grpc/proto/project.proto`, `libs/common/src/grpc/project-grpc.interface.ts`.

## RPCs (added to `ProjectService` in `project.proto`)

| RPC | Request → Response |
|---|---|
| `ClaimIntegrationDeliveries` | `{channel, workerId, limit, leaseSeconds}` → `{bundles: [{deliveryIds[], subscriptionId, destinationJson, correlationId, items: [{eventType, payloadJson}], attempts}]}` |
| `AcknowledgeIntegrationDelivery` | `{deliveryIds[], workerId}` → `{success}` |
| `FailIntegrationDelivery` | `{deliveryIds[], workerId, errorCode, retryable, retryAfterSeconds, disableSubscription}` → `{success}` |

A bundle is a single delivery, or all pending deliveries of one subscription sharing a `correlationId` (max 200). <!-- Updated: Validation Session 1 - bulk bundling -->
| `UpdateIntegrationDestination` | `{channel, oldChatId, newChatId}` → `{updated}` (supergroup migration) |
| `MarkIntegrationDestinationRemoved` | `{channel, chatId, errorCode}` → `{updated}` |
| `ConsumeIntegrationLinkCode` | `{channel, code, chatId, chatTitle}` → `{success, projectName, errorCode}` |

## Files

- Modify `libs/common/src/grpc/proto/project.proto`, `project-grpc.interface.ts`.
- Create `apps/project-service/src/modules/integrations/integration-delivery-transitions.ts` (pure: claim/ack/fail/backoff) + spec.
- Create `integration-delivery.service.ts`, `integration-delivery.grpc.controller.ts`, `integration-link-code.service.ts`; register in `integrations.module.ts`.

## Steps

1. Claim (in transaction, `FOR UPDATE SKIP LOCKED`): for given `channel`, pick per subscription the oldest `pending` delivery whose `nextAttemptAt` is null/past, only for `active` subscriptions with no unexpired lease on any of their deliveries; limit ≤ 20; lease 15–300 s. Use raw SQL (`DISTINCT ON (subscription_id)`) via `em.getConnection()` if the ORM query cannot express it.
1b. Bundling: if the picked delivery has a `correlationId`, claim it only when the newest event with that (subscription, correlationId) is ≥ 5 s old (quiet window); then lease all pending deliveries of that pair together as one bundle.
2. Ack: only when `leaseOwner = workerId` and status pending → `sent`, `sentAt`.
3. Fail: retryable → backoff `max(retryAfterSeconds, min(2^attempts * 10s, 1h))`; give up → `failed` after 10 attempts; `disableSubscription` → subscription `needs_config` + its pending deliveries `cancelled`.
4. Subscriptions turning `disabled`/`needs_config` cancel pending deliveries (shared helper used by phase 3 too).
5. Link consume: hash code, find unused unexpired code for `channel`; create subscription (or reactivate existing for same project+chat with new filter); mark `usedAt`; return project name. Generic error code on invalid/expired (no enumeration info).
6. Destination update/removal: match `destination->>'chatId'` within `channel`.
7. Retention: delete `sent` deliveries and orphan events older than 30 days (scheduled in the claim path at most once per hour, or a Nest `@Interval`).

## Tests

- Transition spec (backoff, max attempts, lease ownership).
- Claim spec with real DB: one in-flight per subscription; failing subscription with future `nextAttemptAt` does not block another subscription; `channel` filter (insert a `slack` delivery and verify telegram claim ignores it — extension proof).
- Bundling: 30 deliveries with same correlationId → 1 bundle only after quiet window; ack/fail apply to all ids; mixed correlationIds stay separate.
- Link code: expired, reused, wrong channel, success → subscription in correct workspace/project.

## Todo

- [x] Proto + interfaces
- [x] Transitions + spec
- [x] Claim/ack/fail service + gRPC controller
- [x] Correlation bundling with quiet window
- [x] Link code consume
- [x] Destination update/removal
- [x] Retention cleanup
- [x] Specs green; check-types

## Success Criteria

Contract compiles in `@app/common`; specs prove isolation per subscription and per channel; Lark RPCs untouched.

## Security

gRPC listener is internal-only (same as Lark). Link codes stored as sha256 hash, single use, 10 min TTL.

## Implementation notes (2026-12-01)

- Claims are serialized per channel with `pg_advisory_xact_lock(hashtext('integration_claim:<channel>'))` instead of `FOR UPDATE SKIP LOCKED` (DISTINCT ON + lease check is simpler under one short lock; leases still protect in-flight bundles).
- The head of each subscription is its oldest pending delivery; when that head is backing off, the whole subscription waits (keeps order and respects 429 `retry_after`).
- Raw SQL uses schema-qualified table names from metadata so it works in isolated test schemas.
- Retention purge runs from the claim path at most once per hour (30 days).
- Files: `integration-delivery.service.ts`, `integration-delivery-transitions.ts`, `integration-subscription-state.ts`, `integration-link-code.service.ts`, `integration-delivery.grpc.controller.ts`, `integrations.module.ts`; proto/interface in `libs/common/src/grpc/`.
- Evidence: `pnpm test:integration-events` 15/15 (run twice, parallel files); jest 81 suites / 302 tests; `tsc` clean.
