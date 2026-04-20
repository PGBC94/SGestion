---
phase: 04-estimation-cost
plan: "01"
subsystem: cost-tests
tags: [tdd, wave-0, cost, testing]
dependency_graph:
  requires: []
  provides: [server/tests/cost.test.js]
  affects: []
tech_stack:
  added: []
  patterns: [vitest-mock-factory, describe-beforeEach-it]
key_files:
  created:
    - server/tests/cost.test.js
  modified: []
decisions:
  - "Wave 0 test stubs fail at import (RED state) — cost.service.js not yet created, intentional until Plan 03"
  - "Tenant isolation test uses project.findUnique → null to trigger 404 guard path (simpler than vi.doMock for requireSameCompany)"
metrics:
  duration: "~2.5 minutes"
  completed: "2026-04-20"
  tasks_completed: 1
  tasks_total: 1
---

# Phase 4 Plan 01: Wave 0 Test Stubs Summary

**One-liner:** Vitest cost test stubs with 8 describe/it blocks covering all COST-01–COST-06 behaviors in RED state before any implementation.

---

## What Was Built

`server/tests/cost.test.js` — 158 lines, 8 `it()` blocks in 6 `describe` groups.

### Test Coverage

| Test # | Requirement | Behavior |
|--------|-------------|----------|
| 1 | COST-03 | `updateMemberRate` throws 403 for non-admin caller |
| 2 | COST-03 | `updateMemberRate` calls `prisma.companyMember.update` with hourlyRate and currency |
| 3 | COST-01 | `updateTask` with `estimatedHours` calls `prisma.task.update` with that field |
| 4 | COST-04 | `getCostBreakdown` for SM returns array items with `estimatedCost` key |
| 5 | COST-05 | `getCostBreakdown` for SM returns array items with `actualCost` key |
| 6 | COST-06 | `getCostBreakdown` for DEVELOPER returns no `hourlyRate` key on any item |
| 7 | COST-06 | `getCostBreakdown` for DEVELOPER returns no `estimatedCost` or `actualCost` key |
| 8 | COST-06 + tenant | `getCostBreakdown` with missing project throws `{ status: 404 }` |

### Mock Factory

Prisma mock covers all methods needed by the cost service:
- `prisma.timeLog.groupBy` — actual hours aggregation
- `prisma.task.groupBy` — estimated hours aggregation
- `prisma.companyMember.findMany` — hourly rate lookup
- `prisma.companyMember.update` — rate persistence

### RED State Confirmed

Running `cd server && npx vitest run tests/cost.test.js` produces:
```
FAIL  tests/cost.test.js
Error: Cannot find module '/src/modules/cost/cost.service.js'
```
This is intentional — the service is implemented in Plans 02–03.

---

## Verification

```
server/tests/cost.test.js exists: YES
grep -c "it(" cost.test.js: 8
groupBy mocked on timeLog and task: YES
getCostBreakdown imported from cost.service.js: YES
updateMemberRate imported from companies.service.js: YES
Vitest produces output: YES (FAIL with import error)
```

---

## Commits

| Hash | Type | Description |
|------|------|-------------|
| 3896206 | test | Add Wave 0 test stubs for COST-01 through COST-06 in RED state |

---

## Deviations from Plan

None — plan executed exactly as written.

The `vi.mock('../src/lib/prisma.js')` block uses the exact structure from the plan's `<action>` section. The COST-06 strip tests and the tenant isolation test (test 8) follow the simplified approach recommended in the plan (null project → 404, not `vi.doMock` for `requireSameCompany`).

---

## Known Stubs

None — this IS the stub plan. All 8 tests are intentionally failing stubs in RED state. They will transition to GREEN as Plans 02 (companies extension), 03 (cost service), and onward are executed.

---

## Threat Flags

None — test file contains only `vi.fn()` mocks, no real credentials or network access.

---

## Self-Check: PASSED

- `server/tests/cost.test.js` exists: confirmed
- Commit `3896206` exists: confirmed (`git log --oneline -1` shows `3896206 test(04-01): add Wave 0 test stubs...`)
- 8 `it()` calls: confirmed (`grep -c "^\s*it(" = 8`)
- `groupBy` mocked: confirmed on both `timeLog` and `task`
