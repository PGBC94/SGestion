---
phase: 02-sprint-core
plan: 07
subsystem: ui
tags: [react, zustand, sprints, kanban, sprint-lifecycle, non-optimistic]

# Dependency graph
requires:
  - plan: 02-06
    provides: useSprintStore (activeSprint, fetchSprints, setActiveSprint, createSprint), sprints.api.js
affects: [02-08]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Non-optimistic sprint lifecycle: setLoading(true) before await; store updated only on server success; inline error in SprintHeader (not toast)"
    - "KanbanBoard columns prop: accepts optional columns array, defaults to KANBAN_COLUMNS — backward-compatible extension"
    - "Sprint role gate: isScrumMaster derived from currentProject.members.find(m => m.userId === user.id).scrumRole — client-side UX only; server enforces"
    - "Sprint create modal: fixed inset-0 overlay with name/goal/startDate/endDate; error displayed inline below submit button"

key-files:
  created:
    - client/src/pages/SprintPage.jsx
    - client/src/components/sprint/SprintHeader.jsx
  modified:
    - client/src/components/kanban/KanbanBoard.jsx

key-decisions:
  - "KanbanBoard accepts optional columns prop (default KANBAN_COLUMNS) — SprintPage passes SPRINT_KANBAN_COLUMNS (4 cols, no BACKLOG); BoardPage continues to work unchanged"
  - "SprintPage derives isScrumMaster from currentProject.members — requires project to be loaded in useProjectStore; SprintHeader hides lifecycle buttons if project not yet loaded (safe default)"
  - "handleCompleteSprint sets setActiveSprint(null) on success — triggers re-render to empty state without needing a separate fetchSprints round-trip for activeSprint"

requirements-completed: [SPRT-01, SPRT-02, SPRT-03, ROLE-02]

# Metrics
duration: 5min
completed: 2026-04-18
---

# Phase 2 Plan 07: SprintPage and SprintHeader Summary

**SprintPage replaces BoardPage as the sprint Kanban view (D-01) with role-gated empty state and sprint create modal; SprintHeader implements the non-optimistic lifecycle pattern (D-13) with status badge, confirmation step, and inline error display.**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-04-18T20:02:30Z
- **Completed:** 2026-04-18T20:07:00Z
- **Tasks:** 2
- **Files created:** 2 / Files modified: 1

## Accomplishments

- Created `SprintPage.jsx`: fetches sprints on mount via `useSprintStore.fetchSprints`, shows loading state, then either the empty state or the active sprint Kanban view
- Empty state is role-conditional: SCRUM_MASTER sees "No hay sprint activo" heading + "Crear Sprint" CTA + sprint create modal; non-SM sees "Sin sprint activo" + read-only message
- Sprint create modal: `fixed inset-0` overlay with name (required), goal (optional textarea), startDate/endDate (required date inputs); inline error on server failure; dismisses on success
- Active sprint view: `SprintHeader` + `TaskFilters` + `KanbanBoard` (passing `SPRINT_KANBAN_COLUMNS`) + `TaskDetail`
- Created `SprintHeader.jsx`: shows sprint name, status badge (UI-SPEC colors), goal, formatted date range
- SprintHeader lifecycle controls: "Iniciar Sprint" (PLANNING status, SM only), "Completar Sprint" (ACTIVE status, SM only with confirmation step)
- Non-optimistic pattern: `setLoading(true)` fires before the `await`; store updated only after server success; `setLoading(false)` in `finally`
- Inline error rendered as `text-sm text-red-400` directly in the header (not a toast)
- 44px min touch targets on all action buttons (`min-h-[44px]`)
- `aria-label` on all role-dependent buttons per accessibility contract
- Extended `KanbanBoard.jsx` with optional `columns` prop (defaults to `KANBAN_COLUMNS`) — fully backward compatible; `BoardPage.jsx` preserved and unchanged

## Task Commits

Each task was committed atomically:

1. **Task 1: SprintPage.jsx + KanbanBoard columns prop** - `5293c2f` (feat)
2. **Task 2: SprintHeader.jsx non-optimistic lifecycle** - `462c869` (feat)

## Files Created/Modified

- `client/src/pages/SprintPage.jsx` — SprintPage with useSprintStore, role-gated empty state, sprint create modal, active sprint Kanban view
- `client/src/components/sprint/SprintHeader.jsx` — Non-optimistic sprint lifecycle controls with status badge, confirmation step, inline error
- `client/src/components/kanban/KanbanBoard.jsx` — Added `columns` prop with `KANBAN_COLUMNS` default fallback

## Decisions Made

- `KanbanBoard` extended with `columns` prop rather than creating a new component — avoids duplication of DnD wiring; `cols = columns ?? KANBAN_COLUMNS` is the only change
- `handleCompleteSprint` calls `setActiveSprint(null)` synchronously (store setter) after server success — immediately transitions SprintPage to empty state without waiting for `fetchSprints`; `fetchSprints` is still called afterward to refresh the full project sprint list
- `isScrumMaster` derived at SprintPage level and passed down as prop — keeps SprintHeader pure (no store dependencies for role) and easier to test

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None — all data paths are wired to live store and API calls. No placeholder values.

## Threat Surface

Per plan threat model:

| Flag | File | Description |
|------|------|-------------|
| (accepted) T-2-11 | SprintHeader.jsx | isScrumMaster hides buttons client-side only — server-side requireScrumMaster is the enforcement authority |
| (mitigated) T-2-12 | SprintHeader.jsx | Non-optimistic pattern implemented: UI state only updates on server success; failed transition leaves UI in previous correct state |

No new threat surface beyond what the plan's threat model already addressed.

## Self-Check: PASSED

- [x] `client/src/pages/SprintPage.jsx` exists and contains `SPRINT_KANBAN_COLUMNS`
- [x] `client/src/pages/SprintPage.jsx` contains `activeSprint` from useSprintStore
- [x] `client/src/pages/SprintPage.jsx` contains `isScrumMaster` conditional
- [x] `client/src/pages/SprintPage.jsx` contains `SprintHeader` usage
- [x] `client/src/pages/SprintPage.jsx` contains `fixed inset-0` sprint create modal
- [x] `client/src/pages/SprintPage.jsx` contains "Crea un sprint para comenzar a planificar las tareas del equipo."
- [x] `client/src/pages/SprintPage.jsx` contains "El Scrum Master debe iniciar un sprint para que puedas ver las tareas."
- [x] `client/src/pages/BoardPage.jsx` still exists and is unchanged
- [x] `client/src/components/sprint/SprintHeader.jsx` exists
- [x] SprintHeader contains `setLoading(true)` before await
- [x] SprintHeader contains `setActiveSprint(` in try block
- [x] SprintHeader contains `text-red-400` for inline error
- [x] SprintHeader contains `disabled={loading}` on action buttons
- [x] SprintHeader contains `min-h-[44px]` on action buttons
- [x] SprintHeader contains `aria-label="Iniciar Sprint"` and `aria-label="Completar Sprint"`
- [x] SprintHeader contains "Las tareas sin terminar volverán al backlog."
- [x] Server test suite: 42 pass, 1 todo, 0 fail (unchanged across both tasks)
- [x] Commits `5293c2f` and `462c869` exist in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
