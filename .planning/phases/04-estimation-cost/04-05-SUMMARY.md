---
phase: 04-estimation-cost
plan: 05
subsystem: ui
tags: [react, zustand, tailwind, cost, sidebar, navigation, project-settings]

# Dependency graph
requires:
  - phase: 04-estimation-cost/04-04
    provides: CostPage.jsx, cost.api.js, useCostStore.js — client layer and cost breakdown page
  - phase: 04-estimation-cost/04-03
    provides: GET /api/projects/:id/cost endpoint with server-side DEVELOPER role stripping
provides:
  - CostPage accessible at /projects/:id/cost via App.jsx route
  - Sidebar "Costo" nav link after "Tiempo" visible to all project members
  - ProjectSettingsPage "Tarifas" tab for OWNER/ADMIN to set per-member hourly rates
  - Per-member rate form calling PATCH /api/companies/:companyId/members/:userId/rate
affects: [05-analytics]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Tarifas tab role-gate: canEditRoles (OWNER|ADMIN) controls interactive form; non-admins see read-only message"
    - "Rate save pattern: per-member loading/success/error state with 2s auto-dismiss on success"
    - "currentProject.companyId sourced from useProjectStore for API calls — no extra fetch needed"

key-files:
  created: []
  modified:
    - client/src/App.jsx
    - client/src/components/layout/Sidebar.jsx
    - client/src/pages/ProjectSettingsPage.jsx

key-decisions:
  - "No visibility guard on Sidebar Costo link — all roles see nav entry; page adapts based on server response (matches existing Tiempo pattern)"
  - "canEditRoles guard (OWNER or ADMIN ProjectRole) gates the Tarifas interactive form; non-admins see read-only fallback message"
  - "companyId sourced from currentProject.companyId in useProjectStore — no dedicated store for rate management needed"

patterns-established:
  - "Per-row async save state: rateData/rateSaving/rateMsg keyed by userId for independent row interactions"
  - "Inline confirmation auto-dismiss: setTimeout 2000ms clears success msg without requiring user action"

requirements-completed: [COST-01, COST-03]

# Metrics
duration: 20min (Tasks 1-2 automated) + human checkpoint approval
completed: 2026-04-20
---

# Phase 4 Plan 05: Navigation Wiring + Tarifas Tab Summary

**CostPage wired into sidebar nav and App.jsx route; ProjectSettingsPage gains Tarifas tab with per-member hourly rate form validated by human checkpoint (all 6 flows passed)**

## Performance

- **Duration:** ~20 min (automated tasks) + human verification
- **Started:** 2026-04-20
- **Completed:** 2026-04-20
- **Tasks:** 3 (2 auto + 1 human checkpoint)
- **Files modified:** 3

## Accomplishments

- App.jsx route `/projects/:id/cost` registered, CostPage importable and accessible from the browser
- Sidebar "Costo" nav link added after "Tiempo" — visible to all project members; no client-side role guard needed (server handles data visibility)
- ProjectSettingsPage "Tarifas" tab added: per-member rows with hourlyRate input, currency select (USD/EUR/ARS), and "Guardar tarifa" button; role-gated to OWNER/ADMIN; inline "Guardado" success auto-dismisses after 2s; inline "Error al guardar" shown on failure
- Human checkpoint passed: SM 6-column cost table, DEVELOPER 3-column hours-only table, rate save → CostPage total update, sprint selector, estimatedHours in TaskDetail — all 6 verification flows approved

## Task Commits

Each task was committed atomically:

1. **Task 1: Wire CostPage route in App.jsx + Costo link in Sidebar.jsx** - `09ab32e` (feat)
2. **Task 2: Add Tarifas tab to ProjectSettingsPage.jsx** - `1b1f8d0` (feat)
3. **Task 3: Human verify — Phase 4 UI flows** - (human approved — no code commit)

## Files Created/Modified

- `client/src/App.jsx` — Added `import CostPage` and `<Route path="/projects/:id/cost" element={<CostPage />} />`
- `client/src/components/layout/Sidebar.jsx` — Added `{ to: /projects/${project.id}/cost, label: 'Costo' }` to navLinks after Tiempo
- `client/src/pages/ProjectSettingsPage.jsx` — Added `import * as costApi`, three state vars (rateData/rateSaving/rateMsg), handleSaveRate function, "Tarifas" tab in tab bar, and full Tarifas tab panel with per-member rate form

## Decisions Made

- No role guard on the Sidebar "Costo" nav link — consistent with existing "Tiempo" pattern; the CostPage itself renders based on server response fields (hasCostData), not a client scrumRole check
- canEditRoles (OWNER or ADMIN ProjectRole) gates the Tarifas tab interactive form; users without the role see a plain Spanish message instead of an empty/broken form
- companyId sourced from `currentProject.companyId` in useProjectStore — avoids an extra API call and is already populated for all project members

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 4 complete: all 5 plans executed, all 8 cost tests green, human checkpoint passed
- COST-01 through COST-06 requirements all complete
- Phase 5 (Productivity Analytics) can begin: requires Phase 3 firstReviewPassedAt and Phase 4 estimatedHours — both are in place
- No blockers for Phase 5

---
*Phase: 04-estimation-cost*
*Completed: 2026-04-20*
