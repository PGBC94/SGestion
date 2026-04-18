---
phase: 02-sprint-core
plan: 08
subsystem: ui
tags: [react, zustand, backlog, dnd-kit, project-settings, sprint-nav, routing]

# Dependency graph
requires:
  - plan: 02-06
    provides: useBacklogStore (fetchBacklog, reorderTasks, removeTask), useSprintStore, backlog.api.js
  - plan: 02-07
    provides: SprintPage (replaces BoardPage on /board route)
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "BacklogPage DnD with @dnd-kit SortableContext + verticalListSortingStrategy: PointerSensor distance:5 + KeyboardSensor, arrayMove for optimistic reorder"
    - "PRODUCT_OWNER gate via canEdit prop: drag handle shown/active only when isPO; Add to sprint button only when canEdit"
    - "Multi-sprint picker: single-sprint = one-click 'Agregar al sprint'; multi-sprint = dropdown picker with sprint names"
    - "isSprintActive = fullTask?.sprint?.status === 'ACTIVE' for TaskDetail storyPoints lock"
    - "ProjectSettingsPage: ROLE_BADGE color map keyed by ScrumRole; canEditRoles from ProjectRole.OWNER/ADMIN"
    - "Sidebar Configuración link: conditional on currentMember.role OWNER or ADMIN"

key-files:
  created:
    - client/src/pages/BacklogPage.jsx
    - client/src/pages/ProjectSettingsPage.jsx
  modified:
    - client/src/components/kanban/TaskDetail.jsx
    - client/src/App.jsx
    - client/src/components/layout/Sidebar.jsx

key-decisions:
  - "BacklogPage uses @dnd-kit (same package as KanbanBoard) not @hello-pangea/dnd — avoids mixing DnD libraries in same codebase"
  - "handleMoveToSprint calls backlogApi.moveToSprint then removeTask optimistically; on catch re-fetches from server to restore order"
  - "Sidebar imports useAuthStore directly to determine canViewSettings — keeps ProjectNav self-contained without threading props"
  - "isSprintActive and handleFieldChange added to TaskDetail alongside existing handleUpdate — no refactor of existing save pattern"

requirements-completed: [BKLG-01, BKLG-02, BKLG-03, BKLG-04, ROLE-01, ROLE-03, ROLE-04, SPRT-05]

# Metrics
duration: 3min
completed: 2026-04-18
---

# Phase 2 Plan 08: BacklogPage, ProjectSettingsPage, TaskDetail storyPoints, Routing and Navigation Summary

**BacklogPage with DnD reorder (PRODUCT_OWNER only) and per-task 'Add to sprint' button; ProjectSettingsPage with ScrumRole assignment for OWNER/ADMIN; storyPoints field in TaskDetail with ACTIVE sprint lock; /board route now renders SprintPage; Sidebar nav updated to Sprint/Backlog/Bugs/Tiempo/Configuración.**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-04-18T20:15:18Z
- **Completed:** 2026-04-18T20:18:00Z
- **Tasks:** 2
- **Files created:** 2 / Files modified: 3

## Accomplishments

- Created `BacklogPage.jsx`: DnD reorder via `@dnd-kit/sortable` `SortableContext` + `verticalListSortingStrategy`; `BacklogTaskRow` sub-component with drag handle (visible/active for PRODUCT_OWNER only), priority dot, type badge, title, story points badge, assignee avatar, and 'Agregar al sprint' button
- 'Add to sprint' logic: single PLANNING sprint → one-click button; multiple sprints → dropdown picker with sprint names; no sprints → disabled greyed-out button
- Optimistic reorder via `useBacklogStore.reorderTasks` with `arrayMove`; optimistic remove via `useBacklogStore.removeTask` after `moveToSprint`
- Empty state: "El backlog está vacío" / "Las tareas sin sprint asignado aparecerán aquí."
- Loading guard with centered spinner text; error banner on fetch failure
- Created `ProjectSettingsPage.jsx`: member list with avatar, name/email, ScrumRole badge (indigo/purple/blue/gray color map), and ScrumRole dropdown for OWNER/ADMIN (`canEditRoles` guard)
- `handleRoleChange` calls `sprintsApi.updateScrumRole`; per-member error state shown inline
- Updated `TaskDetail.jsx`: `isSprintActive = fullTask?.sprint?.status === 'ACTIVE'`; storyPoints number input in the 2-column grid alongside estimatedHours; disabled + `cursor-not-allowed` + "Bloqueado durante sprint activo" hint when sprint is ACTIVE
- Updated `App.jsx`: `/board` route now renders `<SprintPage />`; added `/backlog` → `<BacklogPage />` and `/settings` → `<ProjectSettingsPage />`; `BoardPage` import removed (SprintPage is the board)
- Updated `Sidebar.jsx`: `ProjectNav` links replaced — Sprint, Backlog, Bugs, Tiempo in order; 'Tablero' removed; `Configuración` NavLink added conditionally for OWNER/ADMIN via `currentMember.role` check

## Task Commits

Each task was committed atomically:

1. **Task 1: BacklogPage with DnD reorder and 'Add to sprint'** - `858caeb` (feat)
2. **Task 2: ProjectSettingsPage + TaskDetail storyPoints + App routes + Sidebar** - `5530cc3` (feat)

## Files Created/Modified

- `client/src/pages/BacklogPage.jsx` — Ordered backlog with DnD reorder (PO only), 'Add to sprint' per task, empty state
- `client/src/pages/ProjectSettingsPage.jsx` — Members list with ScrumRole badges and OWNER/ADMIN-gated dropdown
- `client/src/components/kanban/TaskDetail.jsx` — storyPoints number input with ACTIVE sprint lock (isSprintActive)
- `client/src/App.jsx` — /board → SprintPage; /backlog and /settings routes added
- `client/src/components/layout/Sidebar.jsx` — Sprint, Backlog, Bugs, Tiempo nav; Configuración for OWNER/ADMIN

## Decisions Made

- `@dnd-kit/sortable` used for BacklogPage (same package already wired in KanbanBoard) rather than `@hello-pangea/dnd` to avoid mixing DnD libraries
- `handleMoveToSprint` is optimistic: removes task from local backlog immediately, re-fetches on server error
- `Sidebar.jsx` imports `useAuthStore` directly rather than receiving `currentMember` as a prop — keeps `ProjectNav` self-contained
- `handleFieldChange` added as thin wrapper in TaskDetail to allow field-specific updates without changing existing `handleUpdate` pattern

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None — all data paths are wired to live store and API calls.

## Threat Surface

Per plan threat model (all accepted):

| Flag | File | Description |
|------|------|-------------|
| (accepted) T-2-13 | ProjectSettingsPage.jsx | canEditRoles hides dropdown client-side; server requireOwnerOrAdmin blocks API call regardless |
| (accepted) T-2-14 | TaskDetail.jsx | disabled input is UX only; server 422 enforces storyPoints lock on ACTIVE sprint |
| (accepted) T-2-15 | BacklogPage.jsx | drag handle hidden for non-PO is UX only; server requireProductOwner blocks reorderBacklog API |

## Self-Check: PASSED

- [x] `client/src/pages/BacklogPage.jsx` exists and contains `SortableContext`
- [x] BacklogPage contains `verticalListSortingStrategy`
- [x] BacklogPage contains `useBacklogStore`
- [x] BacklogPage contains `canEdit` prop on BacklogTaskRow
- [x] BacklogPage contains `Agregar al sprint` button text
- [x] BacklogPage contains `El backlog está vacío` empty state
- [x] BacklogPage contains `aria-roledescription="sortable"` on drag handle
- [x] `client/src/pages/ProjectSettingsPage.jsx` exists and contains `ScrumRole`
- [x] ProjectSettingsPage contains `SCRUM_ROLE_LABELS`
- [x] ProjectSettingsPage contains `indigo-500/10` for SCRUM_MASTER badge
- [x] ProjectSettingsPage contains `canEditRoles` guard
- [x] `client/src/components/kanban/TaskDetail.jsx` contains `storyPoints`
- [x] TaskDetail contains `isSprintActive`
- [x] TaskDetail contains `Bloqueado durante sprint activo`
- [x] `client/src/App.jsx` contains `import SprintPage from './pages/SprintPage.jsx'`
- [x] App.jsx contains `element={<SprintPage />}` on /board route
- [x] App.jsx contains `path="/projects/:id/backlog"`
- [x] App.jsx contains `path="/projects/:id/settings"`
- [x] `client/src/components/layout/Sidebar.jsx` contains `'Sprint'` label
- [x] Sidebar contains `'Backlog'` label
- [x] Sidebar contains `Configuración`
- [x] Sidebar does NOT contain `Tablero` (count: 0)
- [x] Server test suite: 42 pass, 1 todo, 0 fail (unchanged across both tasks)
- [x] Commits `858caeb` and `5530cc3` exist in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
