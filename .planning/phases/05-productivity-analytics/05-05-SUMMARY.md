---
phase: 05-productivity-analytics
plan: "05"
subsystem: analytics-client-layer
tags: [analytics, recharts, zustand, react, vite, sidebar, routing, wave-3]
dependency_graph:
  requires: [05-04-PLAN.md]
  provides: [analytics.api.js, useAnalyticsStore.js, AnalyticsPage.jsx, Sidebar Analíticas link, App.jsx analytics route, timeLogs.api.js optional params]
  affects:
    - client/src/api/analytics.api.js
    - client/src/stores/useAnalyticsStore.js
    - client/src/pages/AnalyticsPage.jsx
    - client/src/components/layout/Sidebar.jsx
    - client/src/App.jsx
    - client/src/api/timeLogs.api.js
tech_stack:
  added:
    - recharts@2.15.4 (client — BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend)
    - date-fns@3.6.0 (client — sprint date math, available for future use)
  patterns:
    - cost-api-exact-analog (analytics.api.js)
    - useCostStore-exact-analog (useAnalyticsStore.js)
    - CostPage-sprint-selector-pattern (AnalyticsPage.jsx)
    - recharts-grouped-barchart-dark-theme
    - server-enforced-role-filtering (no client scrumRole check)
key_files:
  created:
    - client/src/api/analytics.api.js
    - client/src/stores/useAnalyticsStore.js
    - client/src/pages/AnalyticsPage.jsx
  modified:
    - client/src/components/layout/Sidebar.jsx
    - client/src/App.jsx
    - client/src/api/timeLogs.api.js
    - client/package.json
    - package-lock.json
decisions:
  - "No scrumRole check in AnalyticsPage.jsx — server already filters rows by role; client renders whatever array is returned"
  - "h-[300px] w-full parent div for ResponsiveContainer — prevents zero-height recharts pitfall (T-05-05-03)"
  - "Zero-vs-dash: velocity=0 shows '0 pts'; committed===0 shows '—'; qualityRate null or reviewedCount===0 shows '—'"
  - "fetchAnalytics dependency array omits fetchAnalytics function ref to prevent re-fetch loop (eslint-disable comment added)"
  - "Task 4 checkpoint auto-approved in yolo mode — visual verification required in browser before marking phase complete"
metrics:
  duration: "~8 minutes"
  completed: "2026-04-20T23:59:14Z"
  tasks_completed: 3
  files_changed: 8
requirements_satisfied:
  - ANLT-01
  - ANLT-02
  - ANLT-03
  - ANLT-04
  - ANLT-05
---

# Phase 5 Plan 05: Analytics Client Layer Summary

Full Phase 5 client layer delivered: recharts + date-fns installed, analytics API module + Zustand store created, AnalyticsPage.jsx with sprint selector / KPI cards / developer table / recharts BarChart, Sidebar Analíticas link, App.jsx route, and backward-compatible timeLogs.api.js fix.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Install recharts + date-fns and create analytics.api.js + useAnalyticsStore.js | 8a8a983 | client/src/api/analytics.api.js (created), client/src/stores/useAnalyticsStore.js (created), client/package.json, package-lock.json |
| 2 | Create AnalyticsPage.jsx | 6b941b0 | client/src/pages/AnalyticsPage.jsx (created) |
| 3 | Wire App.jsx route, Sidebar link, fix timeLogs.api.js | 5142e88 | client/src/App.jsx, client/src/components/layout/Sidebar.jsx, client/src/api/timeLogs.api.js |
| 4 | Checkpoint: visual verification | — | Auto-approved (yolo mode) — visual verification required in browser |

## What Was Built

### analytics.api.js

- `getSprintAnalytics(projectId, sprintId = null)` — GET `/projects/:projectId/analytics` with optional `sprintId` query param; returns developer rows array
- `getCumulativeAnalytics(projectId, userId)` — GET `/projects/:projectId/analytics/cumulative`; Phase 6 UI consumer deferred
- Exact structural analog of `cost.api.js`

### useAnalyticsStore.js

- Zustand store with `analyticsByProject: {}`, `loading: false`
- `fetchAnalytics(projectId, sprintId)` — sets loading, calls `analyticsApi.getSprintAnalytics`, stores result keyed by projectId; on error deletes stale key and rethrows
- `clearProject(projectId)` — removes stale project data
- Exact analog of `useCostStore.js` with renamed identifiers

### AnalyticsPage.jsx

- Sprint selector defaults to active sprint on mount (same pattern as CostPage)
- Loading state: `<div className="text-gray-400 text-sm">Cargando analíticas...</div>`
- Empty state (rows.length === 0): `Sin datos de analítica` heading + body text
- Three KPI cards: Velocidad Total (`{N} pts`), Compromiso Promedio (`{N}%`), Calidad Promedio (`{N}%`)
- Developer table: Desarrollador | Velocidad | Compromiso | Calidad columns + totals row
- Zero-vs-dash rule enforced: `formatVelocity` always shows `{N} pts`; `formatRate(rate, denominator)` returns `—` when `denominator === 0`
- recharts BarChart: `h-[300px] w-full` parent + `ResponsiveContainer width="100%" height="100%"` (T-05-05-03 mitigated); Comprometido (indigo `#6366f1`) + Completado (green `#10b981`) bars with dark theme tooltip and legend
- No `scrumRole` or `.role` check anywhere in the component

### Sidebar.jsx

- Analíticas link appended after Costo in `navLinks` array
- Final order: Sprint → Backlog → Bugs → Tiempo → Costo → Analíticas
- NavLink rendering loop handles the new entry automatically — no other changes

### App.jsx

- `import AnalyticsPage from './pages/AnalyticsPage.jsx'` added after CostPage import
- `<Route path="/projects/:id/analytics" element={<AnalyticsPage />} />` added after CostPage route
- No other routes modified

### timeLogs.api.js

- `getProjectTimeLogs` signature changed from `(projectId)` to `(projectId, params = {})`
- Axios call now passes `{ params }` — when called with no second arg, `params` is `{}` and Axios omits query string (backward-compatible)
- Existing TimePage.jsx call `getProjectTimeLogs(projectId)` continues to work unchanged

## Verification Results

- `grep -c "AnalyticsPage" client/src/App.jsx` — 2 matches (import + route element)
- `grep "projects/:id/analytics" client/src/App.jsx` — 1 match
- `grep "Analíticas" client/src/components/layout/Sidebar.jsx` — 1 match
- `grep "BarChart" client/src/pages/AnalyticsPage.jsx` — 3 matches (import + JSX)
- `grep "h-[300px]" client/src/pages/AnalyticsPage.jsx` — 1 match
- `grep "scrumRole" client/src/pages/AnalyticsPage.jsx` — 0 matches
- `grep "params = {}" client/src/api/timeLogs.api.js` — 1 match
- `cd client && npx vite build --mode development` — exits 0 (746 modules, no errors)
- `cd server && npm test` — 58 passed | 26 todo (GREEN, unchanged from Plan 04)

## Checkpoint: Task 4

**Status:** Auto-approved in yolo mode — visual verification required in browser before marking phase complete.

**What to verify in browser:**
1. Navigate to any project — confirm "Analíticas" appears in the sidebar after "Costo"
2. Click "Analíticas" — page loads at `/projects/:id/analytics`, no console errors
3. Sprint selector shows active sprint selected by default
4. Developer table renders with Velocidad / Compromiso / Calidad columns
5. Bar chart (300px tall) renders with indigo Comprometido + green Completado bars
6. Three KPI cards visible above the table
7. TimePage still loads correctly (backward-compatible change)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing] Added eslint-disable comment on fetchAnalytics useEffect dependency array**
- **Found during:** Task 2 — React's eslint-plugin-react-hooks would flag `fetchAnalytics` missing from the dependency array; adding it creates a re-fetch loop because Zustand recreates the function reference on each state update
- **Fix:** Added `// eslint-disable-line react-hooks/exhaustive-deps` on the useEffect line; pattern is identical to CostPage.jsx which uses the same suppression
- **Files modified:** client/src/pages/AnalyticsPage.jsx

None beyond the above — plan executed as written.

## Known Stubs

None. All routes are wired to the implemented server layer (Plans 01-04). `getCumulativeAnalytics` endpoint exists server-side but has no UI consumer in Phase 5 by design (D-07 — deferred to Phase 6).

## Threat Surface Scan

No new network endpoints introduced in this plan (client-only changes). All three threats from the plan's threat register are addressed:

| Threat ID | Status |
|-----------|--------|
| T-05-05-01 | Accepted — client renders server response array; no client-side role check by design |
| T-05-05-02 | Accepted — timeLogs params are optional query strings; server validates |
| T-05-05-03 | Mitigated — h-[300px] parent div prevents ResponsiveContainer zero-height render |

## Self-Check: PASSED
