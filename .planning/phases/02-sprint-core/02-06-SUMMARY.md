---
phase: 02-sprint-core
plan: 06
subsystem: ui
tags: [zustand, react, sprints, backlog, api, client-state]

# Dependency graph
requires:
  - plan: 02-04
    provides: Sprint API endpoints (getSprints, createSprint, startSprint, completeSprint, etc.)
  - plan: 02-05
    provides: Backlog API endpoints (getBacklog, reorderBacklog, moveToSprint, updateScrumRole)
provides:
  - useSprintStore: projectId-keyed sprint state with fetchSprints, setActiveSprint, createSprint, removeSprint, clearProject
  - useBacklogStore: projectId-keyed backlog state with fetchBacklog, reorderTasks (optimistic), removeTask, setTasks
  - sprints.api.js: thin wrappers for all 8 sprint server endpoints
  - backlog.api.js: thin wrappers for all 3 backlog server endpoints
affects: [02-07, 02-08]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "projectId-keyed state shape: { [projectId]: T[] } — all client stores use this pattern for multi-project support"
    - "setActiveSprint is a synchronous setter (not async) — lifecycle transitions are non-optimistic per D-13; UI updates only after server confirms"
    - "Optimistic reorder with error revert: set local state first, then persist; on catch re-fetch from server to restore order"
    - "API thin wrapper: import api from './axios.js'; export const fn = (...) => api.method(...).then((r) => r.data)"

key-files:
  created:
    - client/src/api/sprints.api.js
    - client/src/api/backlog.api.js
    - client/src/stores/useSprintStore.js
    - client/src/stores/useBacklogStore.js
  modified: []

key-decisions:
  - "setActiveSprint is synchronous (not async) — SprintHeader reads store directly after server confirms transition, so no optimistic update needed"
  - "reorderTasks applies optimistic update before API call and reverts on error — backlog drag-to-reorder UX requires immediate visual feedback"
  - "useBacklogStore.setTasks exposed as separate action — allows BacklogPage to apply local reorder state before calling reorderTasks async"
  - "updateScrumRole included in sprints.api.js (not a separate scrum.api.js) — it was added to projects.routes.js in Plan 05 so grouping by domain proximity"

patterns-established:
  - "Sprint store: sprintsByProject keyed by projectId; activeSprint derived from fetchSprints (find ACTIVE)"
  - "Backlog store: tasksByProject keyed by projectId; reorderTasks handles optimistic + server sync"

requirements-completed: [SPRT-01, SPRT-03, BKLG-01, BKLG-02, BKLG-03]

# Metrics
duration: 5min
completed: 2026-04-18
---

# Phase 2 Plan 06: Client Stores and API Layer for Sprints and Backlog Summary

**Four client files created: sprints.api.js (8 exports), backlog.api.js (3 exports), useSprintStore (synchronous setActiveSprint, projectId-keyed), and useBacklogStore (optimistic reorderTasks with error revert).**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-04-18T19:45:17Z
- **Completed:** 2026-04-18T19:50:00Z
- **Tasks:** 2
- **Files created:** 4 / Files modified: 0

## Accomplishments

- Created `sprints.api.js` with 8 exports matching all server routes from Plan 04: getSprints, createSprint, getSprint, updateSprint, startSprint, completeSprint, deleteSprint, updateScrumRole
- Created `backlog.api.js` with 3 exports matching server routes from Plan 05: getBacklog, reorderBacklog, moveToSprint
- Created `useSprintStore` with projectId-keyed `sprintsByProject`, derived `activeSprint` from fetchSprints, and synchronous `setActiveSprint` per D-13 (non-optimistic lifecycle transitions)
- Created `useBacklogStore` with optimistic `reorderTasks` — applies local state immediately, persists async, reverts to server state on error; `setTasks` exposed for BacklogPage local reorder before async dispatch

## Task Commits

Each task was committed atomically:

1. **Task 1: Create sprints.api.js and backlog.api.js** - `a236737` (feat)
2. **Task 2: Create useSprintStore.js and useBacklogStore.js** - `e3e7473` (feat)

## Files Created/Modified

- `client/src/api/sprints.api.js` — 8 thin wrappers for sprint endpoints (getSprints, createSprint, getSprint, updateSprint, startSprint, completeSprint, deleteSprint, updateScrumRole)
- `client/src/api/backlog.api.js` — 3 thin wrappers for backlog endpoints (getBacklog, reorderBacklog, moveToSprint)
- `client/src/stores/useSprintStore.js` — Zustand store with sprintsByProject, activeSprint, fetchSprints, setActiveSprint, createSprint, removeSprint, clearProject
- `client/src/stores/useBacklogStore.js` — Zustand store with tasksByProject, fetchBacklog, reorderTasks (optimistic), removeTask, setTasks

## Decisions Made

- `setActiveSprint` is a synchronous setter (`(sprint) => set({ activeSprint: sprint })`) — SprintHeader calls server transitions non-optimistically (D-13); store update happens after `await startSprint()` resolves, not before.
- `reorderTasks` applies local state before the API call to give immediate drag-and-drop feedback; catches any server error and re-fetches to restore authoritative order.
- `updateScrumRole` grouped in `sprints.api.js` because it was added to the projects module as part of Plan 05's sprint-core work; a separate file for one function would add unnecessary fragmentation.

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None — all four files are complete with concrete API calls wired to the correct server endpoints. No placeholder data or hardcoded values.

## Threat Surface

No new threat surface introduced. As specified in the plan's threat model:
- T-2-09: useSprintStore holds only data returned by authenticated server responses; no additional secrets
- T-2-10: reorderTasks optimistic update reverts on server error; server enforces requireProductOwner on the endpoint

## Self-Check: PASSED

- [x] `client/src/api/sprints.api.js` exists and contains `export const startSprint = (`
- [x] `client/src/api/sprints.api.js` contains `export const completeSprint = (`
- [x] `client/src/api/sprints.api.js` contains `export const updateScrumRole = (`
- [x] `client/src/api/backlog.api.js` exists and contains `export const moveToSprint = (`
- [x] `client/src/api/backlog.api.js` contains `export const reorderBacklog = (`
- [x] `client/src/stores/useSprintStore.js` contains `create((set, get) =>`
- [x] `client/src/stores/useSprintStore.js` contains `setActiveSprint: (sprint) => set(`
- [x] `client/src/stores/useSprintStore.js` contains `sprintsByProject: {}`
- [x] `client/src/stores/useSprintStore.js` contains `export default useSprintStore`
- [x] `client/src/stores/useBacklogStore.js` contains `create((set, get) =>`
- [x] `client/src/stores/useBacklogStore.js` contains `reorderTasks:` action
- [x] `client/src/stores/useBacklogStore.js` contains `removeTask:` action
- [x] `client/src/stores/useBacklogStore.js` contains `export default useBacklogStore`
- [x] Server test suite: 42 pass, 1 todo, 0 fail (unchanged)
- [x] Commits `a236737` and `e3e7473` exist in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
