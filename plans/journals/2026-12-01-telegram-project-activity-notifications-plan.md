---
title: Telegram project activity notifications plan
date: 2026-12-01
summary: Planned channel-agnostic integration outbox with Telegram as first adapter
---

# Telegram project activity notifications plan

## What happened
Brainstormed and planned Telegram group notifications for project + issue-in-project activity. Plan: `plans/261201-0835-telegram-project-activity-notifications/` (6 phases, ~6d).

## Decision
- Channel-agnostic tables in project-service: `integration_subscriptions`, `integration_events`, `integration_deliveries`, `integration_link_codes`.
- Fan-out happens inside the activity transaction (event + 1 delivery per matching subscription). This replaces the async dispatcher from the brainstorm: durability is the same and it needs no extra worker.
- gRPC claim/ack/fail is keyed by `channel` and mirrors the Lark outbox pattern (`lark-integration.service.ts`).
- Only one delivery per subscription is in flight at a time, which keeps per-group order and stops a failing group from delaying others.
- `/link <code>` uses a one-time hashed code consumed via `getUpdates` long-poll. The poller must run as a single replica.
- One shared bot token, kept in env only and never written to the DB.
- Lark flow left untouched.

## Next steps
Optional red-team/validate, then `/ak-cook` on the plan. Later: migrate Lark onto the shared layer, add digests.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
