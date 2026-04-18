---
phase: 02-sprint-core
plan: 05
subsystem: api
tags: [backlog, scrum-role, story-points, permissions, vitest, testing]

# Dependency graph
requires:
  - plan: 02-01
    provides: requireProductOwner, requireScrumMasterOrAbove, requireProjectMember guards
  - plan: 02-03
    provides: Sprint model with sprintId field on Task, committedAt field
  - plan: 02-04
    provides: sprints service (startSprint, completeSprint) for cross-reference
provides:
  - GET /api/projects/:projectId/backlog (all project members — T-2-04)
  - PATCH /api/projects/:projectId/backlog/reorder (PRODUCT_OWNER only — T-2-05)
  - PATCH /api/projects/:projectId/backlog/:taskId/move-to-sprint (PRODUCT_OWNER only — T-2-05)
  - storyPoints 422 lock when task sprint is ACTIVE (T-2-03)
  - PATCH /api/projects/:id/members/:memberId/scrum-role (OWNER/ADMIN only — T-2-06)
  - backlogRoutes registered in app.js
affects: [02-06, 02-07, 02-08, 03-sprint-quality]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Backlog query pattern: prisma.task.findMany({ where: { projectId, sprintId: null }, orderBy: { order: asc } })"
    - "moveToSprint pattern: sets { sprintId, committedAt: new Date() } atomically"
    - "storyPoints lock pattern: check task.sprintId → sprint.status before prisma.task.update"
    - "updateScrumRole pattern: requireOwnerOrAdmin(caller) using ProjectRole.role field (not scrumRole) — bootstrapping-safe per D-08"

key-files:
  created:
    - server/src/modules/backlog/backlog.routes.js
    - server/src/modules/backlog/backlog.controller.js
    - server/src/modules/backlog/backlog.service.js
  modified:
    - server/src/modules/tasks/tasks.service.js
    - server/src/modules/projects/projects.routes.js
    - server/src/modules/projects/projects.controller.js
    - server/src/modules/projects/projects.service.js
    - server/src/app.js
    - server/tests/sprints.test.js
    - server/tests/backlog.test.js

key-decisions:
  - "getBacklog uses requireProjectMember only (no requireProductOwner) — all roles read per D-12"
  - "reorderBacklog and moveToSprint both require requireProductOwner — write operations are PO-only per D-12"
  - "updateScrumRole uses requireOwnerOrAdmin(caller) on ProjectRole.role field (not scrumRole) — avoids bootstrapping problem per D-08"
  - "storyPoints lock checks task.sprintId first to avoid extra DB query when task not in sprint"
  - "sprints.test.js mock extended with task.findUnique for SPRT-05 — updateTask needs it as first step"

requirements-completed: [BKLG-01, BKLG-02, BKLG-03, BKLG-04, SPRT-05, ROLE-03, ROLE-05]

# Metrics
duration: 15min
completed: 2026-04-18
---

# Phase 2 Plan 05: Backlog Module + storyPoints Lock + scrumRole Endpoint Summary

**Backlog server module created with guard-first authorization (all-read, PO-write), storyPoints service-layer 422 lock on ACTIVE sprints, and updateScrumRole endpoint added to projects module — SPRT-05 and BKLG-03 tests converted from it.todo to passing.**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-04-18T17:09:01Z
- **Completed:** 2026-04-18T17:24:00Z
- **Tasks:** 2
- **Files created:** 3 / Files modified: 7

## Accomplishments

- Created `backlog.routes.js` with 3 endpoints: GET backlog, PATCH reorder, PATCH move-to-sprint
- Created `backlog.controller.js` with Zod validation on reorderSchema and moveToSprintSchema; `validate()` helper follows tasks.controller.js pattern
- Created `backlog.service.js` with guard-first authorization:
  - `getBacklog`: requireSameCompany + requireProjectMember (all roles read — D-12)
  - `reorderBacklog`: + requireProductOwner (write — D-12); prisma.$transaction for atomic reorder
  - `moveToSprint`: + requireProductOwner (write — D-12); sets `committedAt: new Date()`; 404 on sprint mismatch; 409 on COMPLETED sprint
- Extended `tasks.service.js updateTask`: storyPoints 422 lock when `sprint?.status === 'ACTIVE'` (T-2-03, SPRT-05)
- Added `updateScrumRole` to `projects.service.js`: requireSameCompany + requireOwnerOrAdmin(caller) using ProjectRole.role field (T-2-06)
- Added `updateScrumRole` handler to `projects.controller.js` with ScrumRole enum Zod validation
- Added `PATCH /:id/members/:memberId/scrum-role` route to `projects.routes.js`
- Registered `backlogRoutes` in `server/src/app.js` under Phase 2 routes block
- Converted `it.todo` SPRT-05 to real passing test in `sprints.test.js` (also added `task.findUnique` to mock)
- Converted `it.todo` BKLG-03 to real passing test in `backlog.test.js`
- Test suite: 42 pass, 1 todo, 0 fail (up from 40 pass, 3 todo)

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create backlog module — routes + controller + service | `5b1bea8` | server/src/modules/backlog/{backlog.routes.js, backlog.controller.js, backlog.service.js} |
| 2 | storyPoints lock, updateScrumRole endpoint, backlog routes wired, SPRT-05/BKLG-03 tests | `0caa367` | server/src/modules/tasks/tasks.service.js, server/src/modules/projects/{projects.service.js, projects.controller.js, projects.routes.js}, server/src/app.js, server/tests/{sprints.test.js, backlog.test.js} |

## Files Created/Modified

- `server/src/modules/backlog/backlog.routes.js` — Router with authenticate middleware, 3 endpoints
- `server/src/modules/backlog/backlog.controller.js` — 3 handlers with Zod reorderSchema/moveToSprintSchema, validate() helper
- `server/src/modules/backlog/backlog.service.js` — 3 exported functions, guard-first, requireProductOwner on write ops only, committedAt in moveToSprint
- `server/src/modules/tasks/tasks.service.js` — storyPoints 422 lock added to updateTask after requireNotViewer
- `server/src/modules/projects/projects.service.js` — updateScrumRole function appended
- `server/src/modules/projects/projects.controller.js` — ScrumRole import, updateScrumRoleSchema, updateScrumRole handler appended
- `server/src/modules/projects/projects.routes.js` — PATCH /:id/members/:memberId/scrum-role added
- `server/src/app.js` — import backlogRoutes + app.use('/api', backlogRoutes)
- `server/tests/sprints.test.js` — updateTask import added, task.findUnique added to mock, SPRT-05 it.todo → real test
- `server/tests/backlog.test.js` — moveToSprint import added, BKLG-03 it.todo → real test

## Decisions Made

- `getBacklog` is open to all project members (requires only `requireProjectMember`, not `requireProductOwner`) per D-12: "BacklogPage accessible to all project members (read). Only PO can drag-reorder or move tasks to sprint."
- `updateScrumRole` uses `requireOwnerOrAdmin(caller)` which checks `member.role` (ProjectRole), not `member.scrumRole` — this is correct per D-08 to avoid the bootstrapping problem where SM would need to exist before anyone can be assigned SM.
- storyPoints lock positioned after `requireNotViewer` and before `prisma.task.update` — minimal-footprint placement that checks sprint status only when `data.storyPoints` is present.
- SPRT-05 test required adding `task.findUnique` to the sprints.test.js mock (the existing mock only had `task.updateMany`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Missing `task.findUnique` in sprints.test.js mock**
- **Found during:** Task 2 test run (SPRT-05 failing with `Cannot read properties of undefined`)
- **Issue:** The existing `vi.mock` in `sprints.test.js` had `task: { updateMany: vi.fn() }` but `updateTask` calls `prisma.task.findUnique` as its first action. The mock was missing this method.
- **Fix:** Added `findUnique: vi.fn()` to `task` in the mock definition
- **Files modified:** `server/tests/sprints.test.js`
- **Commit:** `0caa367` (included with Task 2)

## Known Stubs

None — all plan goals fully implemented and wired.

## Threat Surface

All mitigations from the plan's threat register are implemented:

| T-ID | Guard | Verified |
|------|-------|---------|
| T-2-03 | tasks.service.updateTask: `sprint?.status === 'ACTIVE'` → 422 — service-layer authority, UI lock is UX only | PASS (SPRT-05) |
| T-2-04 | backlog.service.getBacklog: requireSameCompany + requireProjectMember on every call — cross-project access blocked | PASS (guard pattern) |
| T-2-05 | backlog reorder/moveToSprint: requireProductOwner on all write ops — DEVELOPER/SM get 403 | PASS (guard pattern) |
| T-2-06 | updateScrumRole: requireOwnerOrAdmin(caller) using .role field — DEVELOPER cannot self-elevate | PASS (guard pattern) |

## Self-Check: PASSED

- [x] `server/src/modules/backlog/backlog.service.js` exists and contains `export async function getBacklog(`
- [x] `server/src/modules/backlog/backlog.service.js` contains `export async function moveToSprint(`
- [x] `server/src/modules/backlog/backlog.service.js` contains `sprintId: null` in getBacklog query
- [x] `server/src/modules/backlog/backlog.service.js` contains `committedAt: new Date()`
- [x] `server/src/modules/backlog/backlog.service.js` contains `requireProductOwner(` for reorderBacklog and moveToSprint (lines 41, 56) but NOT inside getBacklog (lines 17-35)
- [x] `server/src/modules/backlog/backlog.routes.js` contains `router.patch('/projects/:projectId/backlog/reorder',`
- [x] `server/src/modules/tasks/tasks.service.js` contains `sprint?.status === 'ACTIVE'` and status 422
- [x] `server/src/modules/projects/projects.service.js` contains `export async function updateScrumRole(`
- [x] `server/src/modules/projects/projects.routes.js` contains `router.patch('/:id/members/:memberId/scrum-role',`
- [x] `server/src/modules/projects/projects.controller.js` contains `export async function updateScrumRole(`
- [x] `server/src/app.js` contains import and app.use for backlogRoutes
- [x] `server/tests/sprints.test.js` SPRT-05 is a real `it()` (not `it.todo`)
- [x] `server/tests/backlog.test.js` BKLG-03 is a real `it()` (not `it.todo`)
- [x] Test suite: 42 pass, 1 todo, 0 fail
- [x] Commits `5b1bea8` and `0caa367` exist in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
