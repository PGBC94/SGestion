---
phase: 01
plan: 07
subsystem: server/authorization
tags: [security, tenant-isolation, ownership-check, blocker-fix]
dependency_graph:
  requires:
    - 01-05 (companies and teams modules)
  provides:
    - CR-01 cross-company guard on assignToProject
    - CR-02 OWNER protection on removeMember
    - CR-03 ownership checks on updateLog/deleteLog
  affects:
    - server/src/modules/teams/teams.service.js
    - server/src/modules/companies/companies.service.js
    - server/src/modules/time-logs/time-logs.service.js
    - server/tests/tenant-isolation.test.js
    - server/tests/companies.test.js
    - server/tests/teams.test.js
tech_stack:
  added: []
  patterns:
    - Cross-company guard pattern (project.companyId !== team.companyId)
    - OWNER role deletion protection
    - Ownership check pattern (log.userId !== userId)
key_files:
  created: []
  modified:
    - server/src/modules/teams/teams.service.js
    - server/src/modules/companies/companies.service.js
    - server/src/modules/time-logs/time-logs.service.js
    - server/tests/tenant-isolation.test.js
    - server/tests/companies.test.js
    - server/tests/teams.test.js
decisions:
  - Ownership checks follow the existing stopTimer pattern (403 with Spanish error message)
  - OWNER deletion returns 400 (bad request) not 403 (not a permission issue, it is a business rule)
  - Cross-company guard uses 403 (access denied) consistent with requireSameCompany pattern
metrics:
  duration: 182s
  completed: 2026-04-18
  tasks_completed: 4
  tasks_total: 4
  files_modified: 6
---

# Phase 1 Plan 7: Gap Closure -- CR-01, CR-02, CR-03 BLOCKER Fixes Summary

Close three BLOCKER authorization gaps found in Phase 1 verification and replace scaffold test stubs with real assertions.

## Completed Tasks

| Task | Name | Commit | Key Files |
|------|------|--------|-----------|
| 1 | CR-01: assignToProject cross-company guard | f971fe7 | server/src/modules/teams/teams.service.js |
| 2 | CR-02: removeMember OWNER protection | d43501c | server/src/modules/companies/companies.service.js |
| 3 | CR-03: updateLog/deleteLog ownership checks | 80b28e6 | server/src/modules/time-logs/time-logs.service.js |
| 4 | Replace scaffold stubs with real test assertions | 74948e6 | server/tests/tenant-isolation.test.js, server/tests/companies.test.js, server/tests/teams.test.js |

## What Was Done

### CR-01: assignToProject cross-company bypass (BLOCKER)
Added project lookup and `project.companyId !== team.companyId` guard in `assignToProject()` between `requireCompanyAdmin(caller)` and the `prisma.$transaction` block. A company ADMIN can no longer assign their team to a project belonging to a different company.

### CR-02: removeMember OWNER protection (BLOCKER)
Added target membership lookup and `target.role === 'OWNER'` guard in `removeMember()`. An ADMIN can no longer delete the OWNER membership, which would permanently orphan the company.

### CR-03: updateLog/deleteLog ownership check (BLOCKER)
Added `log.userId !== userId` ownership checks to both `updateLog()` and `deleteLog()`, matching the existing pattern in `stopTimer()`. All three time log mutation paths now enforce ownership with 403.

### Test Assertions
- `tenant-isolation.test.js`: Replaced 3 stubs with real mocked assertions testing CR-01 (cross-company) and CR-03 (ownership in updateLog/deleteLog)
- `companies.test.js`: Added CR-02 describe block with 2 assertions (OWNER rejection 400 + MEMBER success)
- `teams.test.js`: Replaced first TENT-04 stub with CR-01 cross-company 403 assertion

## Deviations from Plan

None -- plan executed exactly as written.

## Verification Results

| Check | Result |
|-------|--------|
| CR-01 guard present (`project.companyId !== team.companyId`) | PASS |
| CR-02 guard present (`target.role === 'OWNER'`) | PASS |
| CR-03 guards count (`log.userId !== userId` = 3) | PASS |
| No scaffold stubs in tenant-isolation (count = 0) | PASS |
| Full test suite green (5 suites, 29 tests, 0 failures) | PASS |
| INFR-01 hard gate (no getMember/requireMember in modules) | PASS |

## Self-Check: PASSED
