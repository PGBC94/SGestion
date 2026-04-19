---
phase: 03-quality-gates
plan: "02"
subsystem: database-schema
tags: [prisma, schema, quality-gates, acceptance-criteria, dod]
dependency_graph:
  requires: [03-01]
  provides: [AcceptanceCriteria, DodTemplate, DodItem, TaskDodCompletion, Task.firstReviewPassedAt, Task.rejectionReason, Project.dodTemplate]
  affects: [server/prisma/schema.prisma, Prisma client]
tech_stack:
  added: []
  patterns: [composite-pk, cascade-delete, partial-unique-index]
key_files:
  created: []
  modified:
    - server/prisma/schema.prisma
decisions:
  - "TaskDodCompletion uses @@id([taskId, dodItemId]) composite PK — prevents duplicate DoD snapshot records at DB level"
  - "DodTemplate uses @unique on projectId — one template per project enforced at DB level, enabling safe upsert pattern"
  - "All FK relations use onDelete: Cascade — AC/DoD completion records deleted when parent task/item/template is deleted"
  - "firstReviewPassedAt as immutable timestamp — records historical truth when all AC first passed, not mutable live state"
metrics:
  duration: "3 minutes"
  completed: "2026-04-18"
  tasks_completed: 2
  tasks_total: 2
  files_modified: 1
---

# Phase 3 Plan 02: Quality Gates Schema Foundation Summary

**One-liner:** Four new Prisma models (AcceptanceCriteria, DodTemplate, DodItem, TaskDodCompletion) added to schema with composite PK and cascade semantics, database synchronized, Prisma client regenerated.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add four new models and extend Task + Project | bec2d71 | server/prisma/schema.prisma |
| 2 | Push schema to database and regenerate Prisma client | (runtime op) | DB + node_modules/@prisma/client |

## What Was Built

### New Models

**AcceptanceCriteria** — Stores per-task acceptance criteria with `passed` boolean, `order`, and cascade delete from Task. Indexed by `taskId` for efficient querying.

**DodTemplate** — One-per-project template (`projectId @unique`) with cascade delete from Project. Holds ordered DodItem children.

**DodItem** — Individual DoD checklist items belonging to a template. Cascade deletes from DodTemplate.

**TaskDodCompletion** — Snapshot join table with `@@id([taskId, dodItemId])` composite primary key. Prevents duplicate snapshot records at the database level. Cascades from both Task and DodItem.

### Task Model Extensions

- `firstReviewPassedAt DateTime?` — immutable timestamp recorded when all AC first pass; used for quality rate analytics (not mutable live AC state)
- `rejectionReason String?` — PO rejection reason recorded for audit trail
- `acceptanceCriteria AcceptanceCriteria[]` — relation to AC items
- `dodCompletions TaskDodCompletion[]` — relation to DoD snapshot records

### Project Model Extension

- `dodTemplate DodTemplate?` — optional one-to-one relation; null until SM creates template

## Verification Results

```
prisma validate  → PASS (schema valid)
prisma db push   → PASS ("Your database is now in sync with your Prisma schema")
npm test         → PASS (42 passed, 0 failed — 7 test files, 3 skipped)
Prisma client    → PASS (acceptanceCriteria, dodTemplate, dodItem, taskDodCompletion: all typeof object)
```

## Deviations from Plan

### Minor — firstReviewPassedAt grep count

The plan's acceptance criteria stated `grep "firstReviewPassedAt"` should return 2 matches (field + relation/reference). The actual count is 1 — the field appears once as a declaration on the Task model. There is no separate index or reference entry for this field because it's accessed via the Task relation, not as a standalone FK. The schema is correct and valid; the plan's grep expectation was slightly off. No fix needed.

## Known Stubs

None — this plan adds schema only; no application logic or UI components.

## Threat Surface Scan

T-3-02-01 (Tampering — TaskDodCompletion composite PK): Mitigated — `@@id([taskId, dodItemId])` enforced at DB level.
T-3-02-02 (Tampering — DodTemplate @unique projectId): Mitigated — `@unique` constraint on `projectId` enforced at DB level.
T-3-02-03 (Information Disclosure — AcceptanceCriteria relation): Deferred to Plan 03 where auth guards will be applied in `getTask()` include block.
T-3-02-04 (Tampering — onDelete Cascade): Accepted — cascade is correct semantics per plan.

No new threat surface introduced beyond what the plan's threat model covers.

## Self-Check: PASSED

- [x] server/prisma/schema.prisma modified and committed (bec2d71)
- [x] model AcceptanceCriteria — 1 match in schema
- [x] model DodTemplate — 1 match in schema
- [x] model DodItem — 1 match in schema
- [x] model TaskDodCompletion — 1 match in schema
- [x] @@id([taskId, dodItemId]) — 1 match in schema
- [x] firstReviewPassedAt — 1 match in schema
- [x] rejectionReason — 1 match in schema
- [x] dodTemplate DodTemplate? — 1 match in schema
- [x] prisma validate exits 0
- [x] prisma db push exits 0 with "Your database is now in sync"
- [x] npm test: 42 passed, 0 failed
- [x] Prisma client has new model accessors (all typeof object)
