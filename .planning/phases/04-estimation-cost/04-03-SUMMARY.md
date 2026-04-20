---
phase: 04-estimation-cost
plan: "03"
subsystem: cost-server-module
tags: [cost, api, routes, controller, service, role-strip, groupBy, COST-06]
dependency_graph:
  requires:
    - "04-01-PLAN.md"  # cost.test.js RED stubs
    - "04-02-PLAN.md"  # CompanyMember.hourlyRate schema + updateMemberRate
  provides:
    - "GET /api/projects/:projectId/cost endpoint"
    - "cost.routes.js — authenticated route"
    - "cost.controller.js — Zod query validation"
    - "cost.service.getCostBreakdown — groupBy aggregation + COST-06 role strip"
  affects:
    - server/src/app.js  # Phase 4 route block added
tech_stack:
  added: []
  patterns:
    - "prisma.timeLog.groupBy + prisma.task.groupBy for server-side aggregation"
    - "stripCostFields destructuring for server-side DEVELOPER role stripping"
    - "Number(Prisma.Decimal) conversion before arithmetic"
    - "conditional companyMember lookup (null companyId guard)"
key_files:
  created:
    - server/src/modules/cost/cost.routes.js
    - server/src/modules/cost/cost.controller.js
  modified:
    - server/src/modules/cost/cost.service.js  # null companyId guard added
    - server/src/app.js  # Phase 4 route block + costRoutes import
decisions:
  - "cost.service.js was already fully implemented in Plan 02 — Plan 03 only needed routes, controller, and app.js registration"
  - "Null companyId guard added to cost.service companyMember lookup (legacy projects return empty rate array)"
metrics:
  duration: "~3 minutes"
  completed: "2026-04-20"
  tasks_completed: 2
  tasks_total: 2
  files_created: 2
  files_modified: 2
  tests_passed: 8
  tests_total: 50
---

# Phase 4 Plan 03: Cost Server Module Summary

**One-liner:** GET /projects/:projectId/cost endpoint with Zod query validation, prisma groupBy aggregation, and server-side DEVELOPER role stripping (COST-06).

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create cost.routes.js + cost.controller.js | 64af7ce | server/src/modules/cost/cost.routes.js, cost.controller.js |
| 2 | Register cost route in app.js + fix null companyId guard | 7a43263 | server/src/app.js, server/src/modules/cost/cost.service.js |

## What Was Built

The complete cost server module consisting of three files:

- **cost.routes.js** — Router with `authenticate` middleware applied via `router.use(authenticate)`. Registers `GET /projects/:projectId/cost` pointing to `costController.getCostBreakdown`.

- **cost.controller.js** — Validates the optional `sprintId` query param using `getCostQuerySchema` (Zod). Calls `costService.getCostBreakdown(projectId, sprintId ?? null, req.user.sub)`. Standard try/catch/next(err) error propagation.

- **cost.service.js** (pre-existing from Plan 02, patched) — `getCostBreakdown` uses `prisma.timeLog.groupBy` and `prisma.task.groupBy` for server-side aggregation. Applies `requireSameCompany` before any data queries. Strips `hourlyRate`, `estimatedCost`, `actualCost` from response when caller `scrumRole === 'DEVELOPER'` (COST-06). Uses `Number(hourlyRate)` to convert Prisma.Decimal before arithmetic.

- **app.js** — Phase 4 route block added after Phase 3 block with `app.use('/api', costRoutes)`.

## Verification Results

```
Test Files  1 passed (1)          # cost.test.js alone
Tests       8 passed (8)          # all cost tests green

Test Files  8 passed | 3 skipped (11)   # full suite
Tests       50 passed | 26 todo (76)    # no regressions
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical Functionality] Added null companyId guard in cost.service.js**
- **Found during:** Task 2 review
- **Issue:** The existing `cost.service.js` from Plan 02 queried `prisma.companyMember.findMany` unconditionally with `companyId: project.companyId`. When `project.companyId` is null (legacy projects), Prisma would execute a query with `companyId: null` rather than returning an empty array. The plan's action code explicitly showed conditional handling.
- **Fix:** Wrapped companyMember lookup in `project.companyId ? await prisma.companyMember.findMany(...) : []`
- **Files modified:** server/src/modules/cost/cost.service.js
- **Commit:** 7a43263

## Known Stubs

None — the endpoint returns live data from the database.

## Threat Flags

No new security-relevant surface introduced beyond what was modeled in the plan's threat register. All mitigations verified:

| Threat ID | Mitigation | Status |
|-----------|-----------|--------|
| T-4-03-01 | stripCostFields() strips hourlyRate/estimatedCost/actualCost for DEVELOPER | Verified (8/8 tests pass) |
| T-4-03-02 | companyMember rate lookup filtered to project members only | Verified in service code |
| T-4-03-03 | requireSameCompany() called as first action after project load | Verified in service code |
| T-4-03-04 | getCostQuerySchema validates sprintId via Zod | Verified in controller |
| T-4-03-05 | groupBy bounded by team size — accepted | Accepted |

## Self-Check: PASSED

| Item | Status |
|------|--------|
| server/src/modules/cost/cost.routes.js | FOUND |
| server/src/modules/cost/cost.controller.js | FOUND |
| server/src/modules/cost/cost.service.js | FOUND |
| .planning/phases/04-estimation-cost/04-03-SUMMARY.md | FOUND |
| Commit 64af7ce (Task 1) | FOUND |
| Commit 7a43263 (Task 2) | FOUND |
