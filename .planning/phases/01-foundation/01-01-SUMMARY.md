---
phase: 01-foundation
plan: 01
subsystem: auth
tags: [permissions, authorization, viewer, service-layer, refactor]

requires: []
provides:
  - "server/src/lib/permissions.js with 11 exported guards"
  - "All 6 service files importing from permissions.js (no local getMember/requireMember)"
  - "VIEWER write enforcement on all 17+ write mutations across tasks, bugs, checklists, labels, time-logs"
affects: [02-sprint-core, 03-quality-gates, 04-estimation-cost, 05-analytics]

tech-stack:
  added: []
  patterns:
    - "Service-layer auth: all guards imported from server/src/lib/permissions.js"
    - "VIEWER block: requireNotViewer(member) called after requireProjectMember in every write mutation"
    - "stopTimer pattern: member lookup required before userId ownership check"

key-files:
  created:
    - server/src/lib/permissions.js
  modified:
    - server/src/modules/tasks/tasks.service.js
    - server/src/modules/bugs/bugs.service.js
    - server/src/modules/checklists/checklists.service.js
    - server/src/modules/labels/labels.service.js
    - server/src/modules/projects/projects.service.js
    - server/src/modules/time-logs/time-logs.service.js

key-decisions:
  - "projects.service.js write mutations use requireOwnerOrAdmin (blocks VIEWERs implicitly) — no redundant requireNotViewer needed"
  - "stopTimer: member lookup added before userId check per RESEARCH.md special case"
  - "requireSameCompany exported as async (calls getCompanyMember for nullable companyId check)"

patterns-established:
  - "permissions.js is the single import for all auth guards — never define getMember/requireMember locally"
  - "requireNotViewer always called after requireProjectMember, before business logic"

requirements-completed:
  - INFR-01
  - INFR-03

duration: 20min
completed: 2026-04-17
---

# Plan 01-01: Permissions Consolidation Summary

**Centralized 11 permission guards in server/src/lib/permissions.js; refactored all 6 service files to import from it; VIEWER write enforcement added to all write mutations**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-04-17
- **Tasks:** 2
- **Files modified:** 7 (1 created, 6 modified)

## Accomplishments
- Created `server/src/lib/permissions.js` with 11 exported guards: `getProjectMember`, `requireProjectMember`, `requireOwnerOrAdmin`, `requireOwner`, `requireNotViewer`, `getCompanyMember`, `requireCompanyMember`, `requireCompanyAdmin`, `requireSameCompany`, `requireScrumMasterOrAbove`, `requireProductOwner`
- Removed local `getMember`/`requireMember` helpers from all 6 service files; replaced with imports from `permissions.js`
- Added `requireNotViewer` to write mutations across tasks (7), bugs (4), checklists (5), labels (2), time-logs (5) — 23 total calls covering all 17+ identified mutations
- Special case: `stopTimer` now performs member lookup + `requireNotViewer` before the userId ownership check

## Task Commits

1. **Task 1: Create permissions.js** - `424ad08` (feat)
2. **Task 2: Refactor 6 service files** - `a4bf5b4` (feat)

## Files Created/Modified
- `server/src/lib/permissions.js` — New centralized permission guards
- `server/src/modules/tasks/tasks.service.js` — Imports from permissions.js; 7 requireNotViewer calls
- `server/src/modules/bugs/bugs.service.js` — Imports from permissions.js; 4 requireNotViewer calls
- `server/src/modules/checklists/checklists.service.js` — Imports from permissions.js; 5 requireNotViewer calls
- `server/src/modules/labels/labels.service.js` — Imports from permissions.js; 2 requireNotViewer calls
- `server/src/modules/projects/projects.service.js` — Imports from permissions.js; uses requireOwnerOrAdmin (blocks VIEWERs)
- `server/src/modules/time-logs/time-logs.service.js` — Imports from permissions.js; 5 requireNotViewer calls

## Decisions Made
- `projects.service.js` write operations (updateProject, deleteProject, addMember, removeMember) are OWNER/ADMIN-gated — `requireOwnerOrAdmin` is stricter than `requireNotViewer`, so no redundant call needed
- `requireSameCompany` implemented as async (must call `getCompanyMember` to verify company membership)

## Deviations from Plan
None — plan executed exactly as written.

## Issues Encountered
Agent ran out of Bash permission budget before committing Task 2. Orchestrator committed on behalf of agent after verifying correctness via grep gates.

## Self-Check: PASSED

- `grep -r "function getMember" server/src/modules/` → zero results
- `grep -r "function requireMember" server/src/modules/` → zero results
- All 6 files import from `../../lib/permissions.js`

## Next Phase Readiness
- INFR-01 hard gate: PASSED — grep returns empty
- permissions.js exports all guards needed for Phase 2 Scrum role checks
- Wave 2 dependency met: 01-04 and 01-05 can import from permissions.js immediately

---
*Phase: 01-foundation*
*Completed: 2026-04-17*
