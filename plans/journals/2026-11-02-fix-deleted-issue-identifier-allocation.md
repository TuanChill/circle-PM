---
title: Fix deleted issue identifier allocation
date: 2026-11-02
summary: Reserve identifiers of deleted issues during issue creation.
---

# Fix deleted issue identifier allocation

## What happened
Issue creation could reuse an identifier held by a soft-deleted issue, violating the database uniqueness constraint.

## Decision
Include deleted issues in identifier allocation and collision checks, preserving restoration and existing identifiers. Added regression coverage and verified archive behavior and TypeScript.

## Next steps
Deploy the backend change and verify issue creation against the target environment.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
