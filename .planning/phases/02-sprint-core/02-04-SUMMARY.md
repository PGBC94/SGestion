---
phase: 02-sprint-core
plan: 04
subsystem: api
tags: [sprints, service, controller, routes, transaction, socket.io, permissions, vitest]

# Dependency graph
requires:
  - plan: 02-01
    provides: requireScrumMaster, requireScrumMasterOrAbove, emitToProject guards
  - plan: 02-02
    provides: scrumRole column on ProjectMember
  - plan: 02-03
    provides: Sprint model + SprintStatus enum + partial unique index SPRT-02
provides:
  - GET /api/projects/:projectId/sprints (any project member)
  - POST /api/projects/:projectId/sprints (SCRUM_MASTER or PO only)
  - GET /api/sprints/:id (any project member)
  - PATCH /api/sprints/:id (SCRUM_MASTER or PO, PLANNING only)
  - POST /api/sprints/:id/start (SCRUM_MASTER only, PLANNING->ACTIVE, 409 on duplicate ACTIVE)
  - POST /api/sprints/:id/complete (SCRUM_MASTER only, ACTIVE->COMPLETED, atomic transaction)
  - DELETE /api/sprints/:id (SCRUM_MASTER or PO, PLANNING only)
  - sprintsRoutes registered at /api in app.js
affects: [02-05, 02-06, 02-07, 02-08]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Guard-first pattern: requireSameCompany + requireProjectMember + role guard as first actions in every exported service function"
    - "Atomic sprint completion: prisma.$transaction sets COMPLETED + updateMany non-DONE tasks to sprintId=null, committedAt=null"
    - "emitToProject called AFTER prisma.$transaction resolves — never inside the callback"
    - "P2002 catch pattern for partial unique index: service-layer check + DB index backstop both guard against concurrent ACTIVE sprints"
    - "requireScrumMaster (strict) for lifecycle transitions; requireScrumMasterOrAbove for CRUD"

key-files:
  created:
    - server/src/modules/sprints/sprints.routes.js
    - server/src/modules/sprints/sprints.controller.js
    - server/src/modules/sprints/sprints.service.js
  modified:
    - server/src/app.js
    - server/tests/sprints.test.js

key-decisions:
  - "requireScrumMaster (strict, not OrAbove) enforced for startSprint and completeSprint — lifecycle transitions are SM-only per D-13 in CONTEXT.md"
  - "Service-layer friendly check for existing ACTIVE sprint before DB write — better error messages than raw P2002 from DB"
  - "emitToProject positioned outside prisma.$transaction callback — socket emit must not block the DB transaction and must not fire if transaction rolls back"
  - "snapshotSprintMetrics stub comment left in completeSprint transaction body — Phase 5 wiring point is clearly marked"

requirements-completed: [SPRT-01, SPRT-02, SPRT-03, SPRT-04, ROLE-02, ROLE-05]

# Metrics
duration: 11min
completed: 2026-04-18
---

# Phase 2 Plan 04: Sprint Module (Routes + Controller + Service) Summary

**Complete sprint server module created: routes, controller, service with guard-first authorization and atomic completeSprint transaction returning non-DONE tasks to backlog.**

## Performance

- **Duration:** ~11 min
- **Started:** 2026-04-18T15:31:07Z
- **Completed:** 2026-04-18T15:42:xx Z
- **Tasks:** 3
- **Files created:** 3 / Files modified: 2

## Accomplishments

- Created `sprints.routes.js` with all 7 sprint endpoints (GET/POST sprints list, GET/PATCH/DELETE sprint, POST start/complete)
- Created `sprints.controller.js` with Zod validation on create/update schemas; `validate()` helper follows tasks.controller.js pattern
- Created `sprints.service.js` with guard-first authorization on all 7 exported functions:
  - `getSprints` / `getSprint`: any project member
  - `createSprint` / `updateSprint` / `deleteSprint`: requireScrumMasterOrAbove (SM or PO)
  - `startSprint` / `completeSprint`: requireScrumMaster (strict)
- `startSprint`: service-layer active-sprint check + P2002 catch from partial unique index (SPRT-02 double defense)
- `completeSprint`: `prisma.$transaction` atomically sets sprint to COMPLETED and returns non-DONE tasks to backlog (`sprintId=null`, `committedAt=null`) — Phase 5 `snapshotSprintMetrics` stub comment in place
- `emitToProject` called after transaction resolves for both `sprint:started` and `sprint:completed` events
- Registered `sprintsRoutes` in `server/src/app.js` under Phase 2 routes block
- Converted `it.todo` SPRT-02 and SPRT-04 stubs to real passing tests in `sprints.test.js`
- Test suite: 40 pass, 3 todo, 0 fail (up from 38 pass, 5 todo)

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create sprints module — routes + controller | `38e6da7` | server/src/modules/sprints/sprints.routes.js, server/src/modules/sprints/sprints.controller.js |
| 2 | Create sprints.service.js with atomic completeSprint transaction | `b6bd0ce` | server/src/modules/sprints/sprints.service.js |
| 3 | Register sprintsRoutes in app.js + implement SPRT-02/SPRT-04 tests | `8597e09` | server/src/app.js, server/tests/sprints.test.js |

## Files Created/Modified

- `server/src/modules/sprints/sprints.routes.js` — Router with authenticate middleware, 7 endpoints
- `server/src/modules/sprints/sprints.controller.js` — 7 handlers with Zod createSprintSchema/updateSprintSchema, validate() helper
- `server/src/modules/sprints/sprints.service.js` — 7 exported functions, guard-first, prisma.$transaction in completeSprint, emitToProject after transaction
- `server/src/app.js` — import sprintsRoutes + app.use('/api', sprintsRoutes) in Phase 2 block
- `server/tests/sprints.test.js` — Added sprint.findFirst to mock, imported startSprint/completeSprint, converted SPRT-02/SPRT-04 from it.todo to real tests

## Decisions Made

- `requireScrumMaster` (strict) used for `startSprint` and `completeSprint` — lifecycle transitions are SCRUM_MASTER only per decision D-13.
- Service-layer active-sprint check (`prisma.sprint.findFirst`) provides a friendly 409 before the DB write; the partial unique index (SPRT-02) is the atomic backstop for concurrent requests.
- `emitToProject` is outside the `prisma.$transaction` callback — this ensures the socket emit fires only after a successful commit and never blocks the transaction.

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

- `// TODO (Phase 5): call snapshotSprintMetrics(sprintId, tx) here` in `completeSprint` at line 157 of `sprints.service.js` — intentional placeholder, wired in Phase 5 Plan 01 (analytics snapshot).

## Threat Surface

No new threat surface beyond what the plan's threat model already covers. All three mitigations from the threat register are implemented:
- T-2-01: `requireScrumMaster(member)` as first role check in startSprint/completeSprint — DEVELOPER gets 403
- T-2-02: Service-layer check + P2002 catch from partial index — concurrent ACTIVE sprint prevented
- T-2-04: `requireSameCompany` + `requireProjectMember` on all read functions — sprint data is project-scoped

## Self-Check: PASSED

- [x] `server/src/modules/sprints/sprints.routes.js` exists and contains `router.post('/sprints/:id/start',`
- [x] `server/src/modules/sprints/sprints.controller.js` exists and contains `export async function completeSprint(`
- [x] `server/src/modules/sprints/sprints.service.js` exists and contains `prisma.$transaction(`
- [x] `server/src/modules/sprints/sprints.service.js` contains `// TODO (Phase 5): call snapshotSprintMetrics`
- [x] `server/src/modules/sprints/sprints.service.js` `emitToProject` at line 161 is after `prisma.$transaction` closes at line 159
- [x] `server/src/modules/sprints/sprints.service.js` contains `status: { not: 'DONE' }` in updateMany
- [x] `server/src/app.js` contains import and app.use for sprintsRoutes
- [x] `server/tests/sprints.test.js` SPRT-02 is a real `it()` (not `it.todo`)
- [x] Test suite: 40 pass, 3 todo, 0 fail
- [x] Commits `38e6da7`, `b6bd0ce`, `8597e09` exist in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
