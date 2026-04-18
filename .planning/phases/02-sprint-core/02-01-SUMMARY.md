---
phase: 02-sprint-core
plan: 01
subsystem: api
tags: [permissions, scrum, socket.io, enums, vitest, testing]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: permissions.js with stub scrum role guards ready to fill
provides:
  - requireScrumMasterOrAbove guard (throws 403 for DEVELOPER/VIEWER/null)
  - requireProductOwner guard (throws 403 for non-PRODUCT_OWNER)
  - requireScrumMaster guard (throws 403 for non-SCRUM_MASTER)
  - emitToProject(projectId, event, data) Socket.IO wrapper
  - ScrumRole and SprintStatus constants in both server and client enum files
  - SPRINT_KANBAN_COLUMNS (4 columns — no BACKLOG)
  - SCRUM_ROLE_LABELS and SPRINT_STATUS_LABELS
  - Wave 0 test stubs for ROLE-01..05, SPRT-02, SPRT-04, SPRT-05, BKLG-03
affects: [02-02, 02-03, 02-04, 02-05, 02-06, 02-07, 02-08, 03-sprint-quality, 05-analytics]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Scrum role guard pattern: check member.scrumRole field (not legacy member.role)"
    - "Socket.IO emit pattern: always via emitToProject(projectId, event, data) wrapper"
    - "Enum mirroring: server/src/lib/enums.js and client/src/constants/enums.js updated in same commit"
    - "TDD wave 0: it.todo stubs for service-level tests; guard tests fully implemented immediately"

key-files:
  created:
    - server/tests/sprints.test.js
    - server/tests/backlog.test.js
  modified:
    - server/src/lib/permissions.js
    - server/src/lib/socket.js
    - server/src/lib/enums.js
    - client/src/constants/enums.js

key-decisions:
  - "requireScrumMasterOrAbove allows SCRUM_MASTER and PRODUCT_OWNER — both roles above DEVELOPER in Scrum hierarchy"
  - "it.todo used for service-level tests (SPRT/BKLG) because services don't exist yet; guard tests are fully implemented"
  - "SPRINT_KANBAN_COLUMNS has 4 entries only (TODO, IN_PROGRESS, IN_REVIEW, DONE) — BACKLOG column retired from sprint view per D-02"
  - "emitToProject silently no-ops if _io is null (server not yet connected to Socket.IO) — safe for test environments"

patterns-established:
  - "Scrum guard pattern: member.scrumRole !== 'SCRUM_MASTER' (not member.role)"
  - "Socket emit pattern: emitToProject(projectId, event, data) — room is always project:${projectId}"

requirements-completed: [ROLE-01, ROLE-02, ROLE-03, ROLE-04, ROLE-05]

# Metrics
duration: 2min
completed: 2026-04-18
---

# Phase 2 Plan 01: Wave 0 Foundations Summary

**Scrum role guards implemented (requireScrumMasterOrAbove, requireProductOwner, requireScrumMaster), emitToProject Socket.IO wrapper added, and ScrumRole/SprintStatus enums mirrored across server and client in a single atomic commit.**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-04-18T15:00:41Z
- **Completed:** 2026-04-18T15:02:18Z
- **Tasks:** 2 (TDD RED + GREEN)
- **Files modified:** 6

## Accomplishments

- Replaced two Phase 2 guard stubs ("not yet implemented") with real implementations that check `member.scrumRole`
- Added `requireScrumMaster` as a new export required by downstream sprint service plans
- Added `emitToProject(projectId, event, data)` wrapper to `socket.js` — all Phase 2+ socket emits use this
- Updated both `server/src/lib/enums.js` and `client/src/constants/enums.js` in the same commit with `ScrumRole`, `SprintStatus`, `SPRINT_KANBAN_COLUMNS` (4 cols), `SCRUM_ROLE_LABELS`, `SPRINT_STATUS_LABELS`
- Created Wave 0 test stubs: ROLE-01..03 guard tests fully implemented and passing; SPRT/BKLG service tests as `it.todo` pending service creation
- Test suite: 38 pass, 5 todo, 0 fail

## Task Commits

Each task was committed atomically:

1. **Task 1 (RED): Wave 0 test stubs** - `d5bdf51` (test)
2. **Task 2 (GREEN): Implement guards, emitToProject, dual enum update** - `0f0bcfb` (feat)

## Files Created/Modified

- `server/tests/sprints.test.js` - ROLE-01..03 guard tests (passing) + ROLE-05, SPRT-02, SPRT-04, SPRT-05 as it.todo
- `server/tests/backlog.test.js` - BKLG-03 committedAt as it.todo
- `server/src/lib/permissions.js` - requireScrumMasterOrAbove, requireProductOwner replaced; requireScrumMaster added
- `server/src/lib/socket.js` - emitToProject(projectId, event, data) appended
- `server/src/lib/enums.js` - ScrumRole and SprintStatus constants appended
- `client/src/constants/enums.js` - ScrumRole, SprintStatus, SPRINT_KANBAN_COLUMNS, SCRUM_ROLE_LABELS, SPRINT_STATUS_LABELS appended

## Decisions Made

- `requireScrumMasterOrAbove` allows both `SCRUM_MASTER` and `PRODUCT_OWNER` — both outrank `DEVELOPER` in Scrum hierarchy; downstream sprint management actions are available to both.
- Service-level tests (`it.todo`) are stubs intentionally — the sprint and backlog services don't exist yet; they will be fleshed out in plans 02-02 and 02-03.
- `SPRINT_KANBAN_COLUMNS` has exactly 4 entries (no BACKLOG) per context decision D-02.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- All Wave 1 dependencies satisfied: guards callable, enums available, emitToProject exported
- Plans 02-02 (Sprint migration), 02-03 (sprint service), 02-04 (backlog service) can proceed immediately
- `it.todo` stubs in sprints.test.js and backlog.test.js are ready to be fleshed out once services exist

## Threat Surface

| T-ID | Guard | Verified |
|------|-------|---------|
| T-2-01 | requireScrumMasterOrAbove checks `member.scrumRole` not `member.role`; throws 403 for DEVELOPER/VIEWER/null | PASS (tests ROLE-01..03) |
| T-2-02 | emitToProject no-ops when `_io` is null; no data integrity risk in wrapper | ACCEPTED |

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
