---
phase: 05-productivity-analytics
plan: "03"
subsystem: analytics-service
tags: [analytics, prisma-groupby, snapshot, role-gate, timepage-fix, wave-2]
dependency_graph:
  requires: [05-01-PLAN.md, 05-02-PLAN.md]
  provides: [analytics.service.js, snapshotSprintMetrics wired, server-side date filter]
  affects:
    - server/src/modules/analytics/analytics.service.js
    - server/src/modules/sprints/sprints.service.js
    - server/src/modules/time-logs/time-logs.service.js
    - server/src/modules/time-logs/time-logs.controller.js
    - server/tests/sprints.test.js
tech_stack:
  added: []
  patterns:
    - prisma-groupby-aggregate
    - snapshot-in-transaction
    - role-gated-response
    - optional-server-side-date-filter
key_files:
  created:
    - server/src/modules/analytics/analytics.service.js
  modified:
    - server/src/modules/sprints/sprints.service.js
    - server/src/modules/time-logs/time-logs.service.js
    - server/src/modules/time-logs/time-logs.controller.js
    - server/tests/sprints.test.js
decisions:
  - "getSprintAnalytics signature is (projectId, sprintId, userId) — test file is authoritative over plan text"
  - "SPRT-04 tx mock extended with task.groupBy and sprintMetric.createMany to accommodate wired snapshotSprintMetrics"
  - "getCumulativeAnalytics signature uses callerUserId as third param (distinct from targetUserId for DEVELOPER self-only guard)"
  - "sprint:metricsSnapshotted emitted after sprint:completed (both after transaction)"
metrics:
  duration: "~18 minutes"
  completed: "2026-04-20"
  tasks_completed: 3
  files_changed: 5
requirements_satisfied:
  - ANLT-01
  - ANLT-02
  - ANLT-03
  - ANLT-05
---

# Phase 5 Plan 03: Analytics Service Implementation Summary

Analytics service layer implemented with Prisma groupBy aggregate queries only: snapshotSprintMetrics (7 groupBy calls inside transaction), getSprintAnalytics (COMPLETED reads snapshot / ACTIVE computes live with D-04 developer anchor), getCumulativeAnalytics (history endpoint); wired into completeSprint transaction; TimePage anti-pattern fixed server-side.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create analytics.service.js with 3 exports | 2467ed9 | server/src/modules/analytics/analytics.service.js (created, 259 lines) |
| 2 | Wire snapshotSprintMetrics into completeSprint + emit | 72436e3 | server/src/modules/sprints/sprints.service.js, server/tests/sprints.test.js |
| 3 | Fix TimePage anti-pattern — add optional dateFrom/dateTo filter | e70a5f5 | server/src/modules/time-logs/time-logs.service.js, server/src/modules/time-logs/time-logs.controller.js |

## What Was Built

### analytics.service.js

- **snapshotSprintMetrics(sprintId, tx):** 7 `tx.task.groupBy` calls covering velocity, committed points, done-committed count, committed-task count, quality pass, reviewed count. No `findMany` anywhere. Division-by-zero guards on both `commitmentRate` and `qualityRate`. `createMany({ skipDuplicates: true })` as secondary defense against duplicate snapshots.
- **getSprintAnalytics(projectId, sprintId, userId):** Full guard sequence (requireSameCompany + requireProjectMember). COMPLETED sprints read from SprintMetric snapshot. ACTIVE sprints compute live with `projectMember.findMany` as developer anchor (D-04 — zeroed rows for devs with no tasks). Server-side role gate: DEVELOPER sees only own row (T-05-03-01).
- **getCumulativeAnalytics(projectId, targetUserId, callerUserId):** Guard sequence. DEVELOPER can only request their own metrics (T-05-03-03). Returns time-series array ordered by sprint startDate.

### sprints.service.js

- Import added: `import { snapshotSprintMetrics } from '../analytics/analytics.service.js'`
- TODO comment at line 187 replaced with `await snapshotSprintMetrics(sprintId, tx)` — called INSIDE `prisma.$transaction` (ANLT-05)
- `emitToProject(projectId, 'sprint:metricsSnapshotted', { sprintId })` added after transaction resolves

### time-logs.service.js + time-logs.controller.js

- `getProjectTimeLogs` signature extended to `(projectId, userId, { dateFrom, dateTo } = {})`
- Prisma `where` clause adds conditional `startedAt: { gte: new Date(dateFrom) }` / `lte: new Date(dateTo)` filters
- Controller extracts `dateFrom`/`dateTo` from `req.query` and passes as third argument
- Backward compatible: no params = identical behavior to previous implementation (Pitfall 7 guard)

## Verification Results

- `grep "export async function snapshotSprintMetrics"` — 1 match
- `grep "task.findMany" analytics.service.js` — 0 matches
- `grep "await snapshotSprintMetrics(sprintId, tx)" sprints.service.js` — 1 match (inside transaction)
- `grep "TODO (Phase 5)" sprints.service.js` — 0 matches
- `grep "dateFrom.*dateTo" time-logs.service.js` — 1 match
- `grep "AcceptanceCriteria\|\.passed" analytics.service.js` — 0 matches
- `cd server && npm test` — 58 passed | 26 todo (all GREEN, 7 analytics + 51 existing)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] getSprintAnalytics parameter order corrected per test contract**
- **Found during:** Task 1
- **Issue:** Plan text specified `getSprintAnalytics(sprintId, projectId, userId)` but the test file (Plan 01 artifact) calls `getSprintAnalytics('proj-1', 'sp-1', 'dev-1')` — i.e., `(projectId, sprintId, userId)`. Test is authoritative.
- **Fix:** Implemented with `(projectId, sprintId, userId)` signature to match the existing test contracts.
- **Files modified:** server/src/modules/analytics/analytics.service.js

**2. [Rule 1 - Bug] SPRT-04 tx mock extended for snapshotSprintMetrics**
- **Found during:** Task 2
- **Issue:** After wiring `snapshotSprintMetrics` into completeSprint's transaction callback, the existing SPRT-04 test failed because the tx mock only had `sprint.update` and `task.updateMany` — but `snapshotSprintMetrics` now calls `tx.task.groupBy` and `tx.sprintMetric.createMany`.
- **Fix:** Extended SPRT-04 tx mock to include `task: { ..., groupBy: vi.fn().mockResolvedValue([]) }` and `sprintMetric: { createMany: vi.fn().mockResolvedValue({ count: 0 }) }`.
- **Files modified:** server/tests/sprints.test.js

## Known Stubs

None. All three exports are fully implemented. getCumulativeAnalytics has no UI consumer in Phase 5 by design (D-07 in CONTEXT.md — Phase 6 deferred); the server endpoint is complete and functional.

## Threat Surface Scan

No new network endpoints in this plan (routes/controller built in Plan 04). All three service functions apply the full guard sequence (requireSameCompany + requireProjectMember). Threat register items addressed:

| Threat ID | Status |
|-----------|--------|
| T-05-03-01 | Mitigated — server-side DEVELOPER row filter in getSprintAnalytics |
| T-05-03-02 | Mitigated — sprint.projectId !== projectId check throws 404 |
| T-05-03-03 | Mitigated — DEVELOPER callerUserId !== targetUserId returns [] |
| T-05-03-04 | Mitigated — skipDuplicates: true + @@unique([sprintId, userId]) DB constraint |
| T-05-03-05 | Mitigated — requireSameCompany at start of both service functions |

## Self-Check

- [x] `server/src/modules/analytics/analytics.service.js` exists (259 lines)
- [x] `grep "export async function snapshotSprintMetrics"` — 1 match
- [x] `grep "export async function getSprintAnalytics"` — 1 match
- [x] `grep "export async function getCumulativeAnalytics"` — 1 match
- [x] `grep "task.findMany" analytics.service.js` — 0 matches
- [x] `grep "skipDuplicates: true"` — 1 match
- [x] `grep "committedTasks === 0 ? 0"` — 2 matches (snapshotSprintMetrics + getSprintAnalytics)
- [x] `grep "reviewed === 0 ? 0"` — 2 matches
- [x] `grep "firstReviewPassedAt"` — 4 matches
- [x] `grep "await snapshotSprintMetrics(sprintId, tx)" sprints.service.js` — 1 match
- [x] `grep "TODO (Phase 5)" sprints.service.js` — 0 matches
- [x] `grep "sprint:metricsSnapshotted"` — 1 match
- [x] `grep "{ dateFrom, dateTo } = {}"` — 1 match in time-logs.service.js
- [x] Commits 2467ed9, 72436e3, e70a5f5 exist in git log
- [x] `npm test` — 58 passed | 26 todo (all GREEN)

## Self-Check: PASSED
