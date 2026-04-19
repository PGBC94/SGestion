---
phase: 03-quality-gates
plan: "03"
subsystem: quality-gate-enforcement
tags: [quality-gate, tasks, assertDodAcClear, DONE-gate, transaction, QUAL-04]
dependency_graph:
  requires: [03-01, 03-02]
  provides:
    - server/src/lib/quality-gate.js (assertDodAcClear utility)
    - server/src/modules/tasks/tasks.service.js (three gated DONE code paths)
  affects:
    - server/src/modules/tasks/tasks.service.js
    - server/src/lib/quality-gate.js
tech_stack:
  added: []
  patterns:
    - "Shared gate utility called by all code paths (no inline logic)"
    - "Prisma callback-form transaction for assertDodAcClear(id, tx) inside reorderTasks"
    - "const db = tx ?? prisma pattern for transaction-safe DB access"
key_files:
  created:
    - server/src/lib/quality-gate.js
  modified:
    - server/src/modules/tasks/tasks.service.js
decisions:
  - "assertDodAcClear checks AC first (fail-fast) — DoD check skipped if AC fails"
  - "Zero AC + zero DoD items = gate passes (no constraint = no block; tasks without requirements can be DONE freely)"
  - "reorderTasks refactored from array-form to callback-form transaction to enable tx passthrough to assertDodAcClear"
  - "getTask include block extended with acceptanceCriteria and dodCompletions for TaskDetail drawer data"
metrics:
  duration: "~2 minutes"
  completed: "2026-04-19"
  tasks_completed: 2
  tasks_total: 2
  files_created: 1
  files_modified: 1
---

# Phase 3 Plan 03: DONE Gate Implementation Summary

**One-liner:** assertDodAcClear(taskId, tx) shared utility blocks DONE transitions server-side across all three code paths — updateStatus, updateTask, and reorderTasks — with 422 Spanish error messages for incomplete AC or DoD items.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create server/src/lib/quality-gate.js | d86deeb | server/src/lib/quality-gate.js |
| 2 | Integrate assertDodAcClear into all three DONE code paths | 0ec2ba4 | server/src/modules/tasks/tasks.service.js |

## What Was Built

### server/src/lib/quality-gate.js

The single shared DONE gate utility — the product differentiator that makes DONE meaningful.

- `assertDodAcClear(taskId, tx)` — checks AC and DoD counts using `const db = tx ?? prisma`
- AC check first: `db.acceptanceCriteria.count({ where: { taskId, passed: false } })` → throws 422 if > 0
- DoD check second: `db.taskDodCompletion.count({ where: { taskId, completed: false } })` → throws 422 if > 0
- Both errors use Spanish messages per project convention
- Zero items on either count = gate passes (correct: no constraints = no block)

### server/src/modules/tasks/tasks.service.js

Four targeted changes implementing QUAL-04:

1. **Import** — `import { assertDodAcClear } from '../../lib/quality-gate.js'` at top of file
2. **updateStatus() gate** — `if (status === 'DONE') { await assertDodAcClear(taskId) }` before `prisma.task.update`
3. **updateTask() gate** — `if (data.status === 'DONE') { await assertDodAcClear(taskId) }` before `prisma.task.update`
4. **reorderTasks() refactor** — array-form `$transaction` replaced with callback-form; `assertDodAcClear(u.id, tx)` called for each update where `u.status === 'DONE'`
5. **getTask() includes** — `acceptanceCriteria` (ordered by `order asc`) and `dodCompletions` (with dodItem text/order) added to the findUnique include block

## Verification Results

```
assertDodAcClear matches in tasks.service.js: 4 (import + 3 code paths)
prisma.$transaction(async (tx) matches: 1 (callback form)
acceptanceCriteria in getTask include: 1 match
dodCompletions in getTask include: 1 match

Test suite: 42 passed | 26 todo (68 total)
Test Files: 7 passed | 3 skipped (10)
```

## Deviations from Plan

None — plan executed exactly as written. The five edits matched the plan's specified diff precisely.

## Known Stubs

None — quality-gate.js stub from Plan 01 replaced with full implementation. No placeholder logic remains.

## Threat Surface Scan

All threats in the plan's threat model are mitigated:

| Threat | Disposition | Status |
|--------|-------------|--------|
| T-3-03-01: updateStatus bypass | mitigate | assertDodAcClear called before prisma.task.update |
| T-3-03-02: updateTask bypass | mitigate | assertDodAcClear called when data.status==='DONE' |
| T-3-03-03: reorderTasks bypass | mitigate | Callback-form tx enables assertDodAcClear(u.id, tx) inside atomic write |
| T-3-03-04: zero-items pass-through | accept | Intentional — no constraints = no gate |

No new threat surface introduced beyond plan's threat model.

## Self-Check: PASSED

Files verified:
- FOUND: server/src/lib/quality-gate.js
- FOUND: server/src/modules/tasks/tasks.service.js

Commits verified:
- d86deeb: feat(03-03): implement assertDodAcClear quality gate utility
- 0ec2ba4: feat(03-03): integrate assertDodAcClear into all three DONE code paths

Grep counts verified:
- assertDodAcClear in quality-gate.js: 1 export declaration
- assertDodAcClear in tasks.service.js: 4 matches (1 import + 3 call sites)
- prisma.$transaction(async: 1 match (callback form)
- acceptanceCriteria in tasks.service.js: 1 match
- dodCompletions in tasks.service.js: 1 match
- err.status = 422 in quality-gate.js: 2 matches
