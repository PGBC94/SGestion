---
phase: 05-productivity-analytics
plan: "04"
subsystem: analytics-http-layer
tags: [analytics, routes, controller, zod-validation, authenticate, wave-3]
dependency_graph:
  requires: [05-03-PLAN.md]
  provides: [analytics.routes.js, analytics.controller.js, app.js Phase 5 block]
  affects:
    - server/src/modules/analytics/analytics.routes.js
    - server/src/modules/analytics/analytics.controller.js
    - server/src/app.js
tech_stack:
  added: []
  patterns:
    - routes-controller-service
    - router-level-authenticate
    - zod-cuid-optional-validation
    - cost-controller-exact-analog
key_files:
  created:
    - server/src/modules/analytics/analytics.routes.js
    - server/src/modules/analytics/analytics.controller.js
  modified:
    - server/src/app.js
decisions:
  - "getCumulativeAnalytics controller passes (projectId, targetUserId, callerUserId) — callerUserId always req.user.sub; targetUserId defaults to req.user.sub when no userId query param"
  - "analyticsRoutes registered immediately after Phase 4 costRoutes block in app.js"
  - "router.use(authenticate) at router level covers both analytics routes with single middleware application"
metrics:
  duration: "~6 minutes"
  completed: "2026-04-20"
  tasks_completed: 2
  files_changed: 3
requirements_satisfied:
  - ANLT-01
  - ANLT-02
  - ANLT-03
  - ANLT-04
---

# Phase 5 Plan 04: Analytics HTTP Layer Summary

Analytics HTTP layer wired: analytics.routes.js (authenticate at router level, two GET routes) and analytics.controller.js (Zod cuid validation for sprintId, error delegation via next(err)) registered in app.js Phase 5 block after cost routes.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create analytics.routes.js and analytics.controller.js | a1e47e3 | server/src/modules/analytics/analytics.routes.js (created), server/src/modules/analytics/analytics.controller.js (created) |
| 2 | Register analyticsRoutes in app.js (Phase 5 route block) | e1fa9c3 | server/src/app.js (import + app.use block added) |

## What Was Built

### analytics.routes.js

- `router.use(authenticate)` applied at the router level — both routes require valid JWT; 401 returned for missing/invalid token (T-05-04-03 mitigated)
- `GET /projects/:projectId/analytics` → `analyticsController.getSprintAnalytics`
- `GET /projects/:projectId/analytics/cumulative` → `analyticsController.getCumulativeAnalytics`
- Exact structural analog of `cost.routes.js`

### analytics.controller.js

- `validate()` helper with Zod `safeParse` — sets `err.status = 422` and `err.details` on failure (T-05-04-01 mitigated)
- `getAnalyticsQuerySchema`: `sprintId: z.string().cuid().optional()` — non-cuid strings rejected with 422
- `getCumulativeQuerySchema`: `userId: z.string().cuid().optional()` — optional target user filter
- `getSprintAnalytics`: calls service with `(projectId, sprintId ?? null, req.user.sub)` — matches `(projectId, sprintId, userId)` service signature
- `getCumulativeAnalytics`: calls service with `(projectId, query.userId ?? req.user.sub, req.user.sub)` — passes both targetUserId and callerUserId for DEVELOPER self-only guard in service layer (T-05-04-02 mitigated)
- Both handlers delegate errors to `next(err)` — no inline error responses

### app.js

- Import: `import analyticsRoutes from './modules/analytics/analytics.routes.js'` added after `costRoutes` import
- Phase 5 route block: `app.use('/api', analyticsRoutes)` immediately after Phase 4 block
- No other lines modified

## Verification Results

- `grep "router.use(authenticate)" analytics.routes.js` — 1 match
- `grep "analyticsRoutes" app.js` — 2 matches (import + app.use)
- `grep "Phase 5 routes" app.js` — 1 match
- `grep "sprintId: z.string().cuid().optional()" analytics.controller.js` — 1 match
- `grep -c "next(err)" analytics.controller.js` — 2 matches
- `node -e "import('./src/app.js').then(() => process.exit(0))"` — exits 0 (app loads OK)
- `cd server && npm test` — 58 passed | 26 todo (all GREEN, unchanged from Plan 03)

## Deviations from Plan

None — plan executed exactly as written. The `getCumulativeAnalytics` controller correctly passes `callerUserId` as the third argument to the service (per the service signature discovered in Plan 03: `getCumulativeAnalytics(projectId, targetUserId, callerUserId)`). Plan text documented this as `(projectId, targetUserId, callerUserId)` which is consistent with the implementation.

## Known Stubs

None. Both routes are fully wired to the implemented service layer. `getCumulativeAnalytics` has no UI consumer in Phase 5 by design (D-07 — Phase 6 deferred); the endpoint is complete and functional.

## Threat Surface Scan

New network endpoints added:
- `GET /api/projects/:projectId/analytics` — protected by authenticate (JWT required), projectId validated server-side via requireSameCompany in service layer
- `GET /api/projects/:projectId/analytics/cumulative` — same protection chain

All four threats from the plan's threat register are mitigated by the implementation:

| Threat ID | Status |
|-----------|--------|
| T-05-04-01 | Mitigated — sprintId rejected with 422 when not cuid format |
| T-05-04-02 | Mitigated — controller passes callerUserId; service enforces DEVELOPER self-only guard |
| T-05-04-03 | Mitigated — router.use(authenticate) blocks all unauthenticated requests |
| T-05-04-04 | Mitigated — requireSameCompany in service layer (Plan 03) |

## Self-Check

- [x] `server/src/modules/analytics/analytics.routes.js` exists
- [x] `server/src/modules/analytics/analytics.controller.js` exists
- [x] `grep "router.use(authenticate)" analytics.routes.js` — 1 match
- [x] `grep "projects/:projectId/analytics/cumulative" analytics.routes.js` — 1 match
- [x] `grep "sprintId: z.string().cuid().optional()" analytics.controller.js` — 1 match
- [x] `grep -c "next(err)" analytics.controller.js` — 2 matches
- [x] `grep "status.*422" analytics.controller.js` — 1 match
- [x] `grep -c "analyticsRoutes" app.js` — 2 matches
- [x] `grep "Phase 5 routes" app.js` — 1 match
- [x] `node -e "import('./src/app.js').then(() => process.exit(0))"` — exits 0
- [x] `npm test` — 58 passed | 26 todo (all GREEN)
- [x] Commits a1e47e3, e1fa9c3 exist in git log

## Self-Check: PASSED
