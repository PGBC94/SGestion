---
phase: 03-quality-gates
plan: "01"
subsystem: test-infrastructure
tags: [tests, stubs, quality-gate, acceptance, dod, vitest]
dependency_graph:
  requires: []
  provides:
    - server/tests/quality-gate.test.js
    - server/tests/acceptance.test.js
    - server/tests/dod.test.js
    - server/src/lib/quality-gate.js
    - server/src/modules/acceptance/acceptance.service.js
    - server/src/modules/dod/dod.service.js
  affects: []
tech_stack:
  added: []
  patterns:
    - vitest it.todo stubs for green suite before implementation
    - vi.mock hoisting pattern from sprints.test.js
key_files:
  created:
    - server/tests/quality-gate.test.js
    - server/tests/acceptance.test.js
    - server/tests/dod.test.js
    - server/src/lib/quality-gate.js
    - server/src/modules/acceptance/acceptance.service.js
    - server/src/modules/dod/dod.service.js
  modified: []
decisions:
  - "Rule 3: Created quality-gate.js stub so import resolves before Plan 03 implements it"
  - "Rule 3: Created acceptance.service.js and dod.service.js stubs so dod.test.js and acceptance.test.js imports resolve before Plan 03-02/04"
metrics:
  duration: 2m
  completed: 2026-04-19
  tasks_completed: 2
  tasks_total: 2
  files_created: 6
  files_modified: 0
---

# Phase 3 Plan 01: Quality Gate Test Stubs Summary

**One-liner:** Vitest it.todo stubs for QUAL-01 through QUAL-06 across three test files — quality-gate, acceptance, and dod — keeping npm test green at 42 passing + 26 todo before any Phase 3 implementation.

## What Was Built

Three test stub files establishing the test contract for all Phase 3 quality gate behaviors:

- **server/tests/quality-gate.test.js** — 4 describe blocks, 8 it.todo stubs covering all QUAL-04 code paths: `assertDodAcClear` AC check, DoD check, `updateStatus` gate, `reorderTasks` gate
- **server/tests/acceptance.test.js** — 4 describe blocks, 11 it.todo stubs covering QUAL-01 (AC CRUD membership), QUAL-05 (submit for review), QUAL-06 (approve/reject review)
- **server/tests/dod.test.js** — 3 describe blocks, 6 it.todo stubs covering QUAL-02 (DoD CRUD SCRUM_MASTER guard), QUAL-03 (TaskDodCompletion snapshot at startSprint, snapshot isolation)

Three stub implementation files created so imports resolve without failing:

- **server/src/lib/quality-gate.js** — exports `assertDodAcClear` (throws "not yet implemented")
- **server/src/modules/acceptance/acceptance.service.js** — exports `getAcceptanceCriteria`, `createItem`, `submitForReview`, `approveReview`, `rejectReview` (all throw "not yet implemented")
- **server/src/modules/dod/dod.service.js** — exports `getTemplate`, `createItem`, `deleteItem`, `reorderItems` (all throw "not yet implemented")

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking Import] `quality-gate.js` did not exist**
- **Found during:** Task 1 verification (`npm test` failed with `Cannot find module '/src/lib/quality-gate.js'`)
- **Issue:** The plan imports `assertDodAcClear` from `quality-gate.js` which is created in Plan 03-03. Without the file the test suite cannot even load.
- **Fix:** Created `server/src/lib/quality-gate.js` stub that exports `assertDodAcClear` (throws "not implemented"). Plan 03-03 will replace with real implementation.
- **Files modified:** `server/src/lib/quality-gate.js` (created)
- **Commit:** f4d5b19

**2. [Rule 3 - Blocking Import] `acceptance` and `dod` modules did not exist**
- **Found during:** Task 2 (imports in acceptance.test.js and dod.test.js reference modules not yet created)
- **Issue:** `acceptance.service.js` and `dod.service.js` are created in Plans 03-02 and 03-04. Without stubs, test files fail to load.
- **Fix:** Created both service stubs with all exported functions throwing "not implemented". Plans 03-02 and 03-04 will replace with real implementations.
- **Files modified:** `server/src/modules/acceptance/acceptance.service.js`, `server/src/modules/dod/dod.service.js` (created)
- **Commit:** b0ad72b

## Test Results

```
Test Files  7 passed | 3 skipped (10)
     Tests  42 passed | 26 todo (68)
```

- 7 existing test files: fully passing
- 3 new stub test files: all-todo (vitest counts these as "skipped" — expected behavior)
- 0 failures

## Self-Check: PASSED

Files verified:
- FOUND: server/tests/quality-gate.test.js
- FOUND: server/tests/acceptance.test.js
- FOUND: server/tests/dod.test.js
- FOUND: server/src/lib/quality-gate.js
- FOUND: server/src/modules/acceptance/acceptance.service.js
- FOUND: server/src/modules/dod/dod.service.js

Commits verified:
- f4d5b19: test(03-01): add QUAL-04 quality-gate stub tests and placeholder implementation
- b0ad72b: test(03-01): add QUAL-01/02/03/05/06 acceptance and dod stub tests

QUAL tag counts verified:
- quality-gate.test.js: QUAL-04 appears 8 times, 8 it.todo stubs
- acceptance.test.js: QUAL-01 x2, QUAL-05 x2, QUAL-06 x4
- dod.test.js: QUAL-02 x2, QUAL-03 x4
