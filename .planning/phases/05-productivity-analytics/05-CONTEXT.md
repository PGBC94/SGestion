# Phase 5: Productivity Analytics — Context

**Gathered:** 2026-04-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 5 delivers: per-developer velocity, commitment rate, and quality pass rate displayed in a sprint analytics page. Sprint metrics are snapshotted atomically on sprint completion and stored in `SprintMetric` rows for historical reads. `TimePage.jsx` date-range filtering is moved to the server. No new sprint lifecycle changes — only the analytics layer and the snapshot call inside the existing `completeSprint` transaction.

New capabilities only — no Phase 4 code is modified except to wire `snapshotSprintMetrics` into the existing `completeSprint` transaction (the TODO comment placeholder is already there).

</domain>

<decisions>
## Implementation Decisions

### AnalyticsPage Layout

- **D-01:** AnalyticsPage uses a **developer rows table** as the primary layout. One row per developer showing: developer name, Velocidad (story pts completed), Compromiso % (commitment rate), Calidad % (quality pass rate). SM/PO sees all rows stacked; DEVELOPER sees only their own row.
- **D-02:** A **grouped bar chart** (recharts `BarChart`) sits below the table. X-axis = developer names, two bars per developer (committed vs completed story points). Same role filter applies — DEVELOPER sees only their own bars.
- **D-03:** Sprint selector dropdown follows the **same pattern as CostPage**: shows ACTIVE + COMPLETED sprints, defaults to active sprint, uses existing `useSprintStore` + `sprintsByProject` state. No new store logic needed for the selector.
- **D-04:** When a sprint has no completed tasks yet (ACTIVE sprint, zero tasks DONE): **show zeroed rows** — developers are listed with 0 velocity, 0% commitment, 0% quality. Same table structure, just zeros. No separate empty-state component needed.

### Spanish UI Labels

- **D-05:** KPI column labels defer to **Claude's discretion** — follow the convention already present in CostPage (e.g., "Horas Est.", "Costo Real"). Suggested: "Velocidad", "Compromiso", "Calidad" matching the Spanish pattern, but planner decides based on available horizontal space and label length.

### Navigation

- **D-06:** **New sidebar link** `Analíticas` added to the per-project sidebar after `Costo`. Final sidebar order: Sprint → Backlog → Bugs → Tiempo → Costo → Analíticas. Route: `/projects/:id/analytics`.

### Active Sprint Freshness

- **D-07:** ACTIVE sprint analytics are computed **on page load only** (fetch on mount). No auto-refresh, no polling, no socket-triggered re-fetch. User navigates away and back to see updated numbers. This is consistent with the existing CostPage behavior.

### Claude's Discretion

- KPI column label text (Spanish abbreviations vs full words) — follow CostPage convention.
- Loading skeleton style — follow CostPage/TimePage loading states.
- `sprint:metricsSnapshotted` Socket.IO emit: planner decides whether to wire a store refresh on this event or keep load-on-mount only (both are valid given D-07).
- `getCumulativeAnalytics` endpoint: build the server endpoint but no UI for historical trend charts in Phase 5 — the endpoint is available for Phase 6 consumption.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning & Requirements
- `.planning/ROADMAP.md` §Phase 5 — Full technical task list, success criteria, risks/pitfalls
- `.planning/REQUIREMENTS.md` — ANLT-01..05 acceptance criteria
- `.planning/STATE.md` — Key decisions table (locked constraints), Phase 5 pitfalls

### Critical Constraints
- `CLAUDE.md` — `snapshotSprintMetrics` inside transaction (ANLT-05), Prisma aggregate queries only (never JS array filtering), `qualityRate` from `firstReviewPassedAt` not live AC state, `TimePage.jsx` anti-pattern to fix

### Existing Code (must read before planning)
- `server/src/modules/sprints/sprints.service.js` — `completeSprint()` line ~187 has the `TODO (Phase 5)` comment; snapshot call goes inside the `prisma.$transaction` block
- `client/src/pages/CostPage.jsx` — Sprint selector + Zustand store pattern to replicate for AnalyticsPage
- `client/src/pages/TimePage.jsx` — Anti-pattern to fix: date-range filter moves from client `logs.filter()` to server query param
- `client/src/components/layout/Sidebar.jsx` — Add `Analíticas` link after `Costo`
- `client/src/stores/useCostStore.js` — Pattern for analytics store
- `client/src/api/cost.api.js` — Pattern for analytics API layer
- `server/src/modules/cost/cost.service.js` — Pattern for analytics service (role-based response shaping)
- `server/src/lib/permissions.js` — `requireProjectMember`, `requireScrumMaster` guards for analytics endpoints
- `server/src/app.js` — Register `/api/analytics` routes (Phase 5 route block after Phase 4)
- `client/src/constants/enums.js` — Check before adding any new enum values

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `useSprintStore` + `sprintsByProject` + `activeSprint`: Sprint selector on AnalyticsPage reuses these directly — no new store state for the selector
- `CostPage.jsx` sprint selector + `selectedSprintId` local state: copy this pattern for `AnalyticsPage.jsx`
- `emitToProject` wrapper: established pattern for `sprint:metricsSnapshotted` emit
- `requireSameCompany` + `getProjectMember` + `requireProjectMember`: same guard sequence as `cost.service.getCostBreakdown` — analytics service follows identical auth pattern

### Established Patterns
- Module: `routes → controller → service` in `server/src/modules/<feature>/`
- Zustand: one store per domain (`useAnalyticsStore` follows `useCostStore` pattern)
- API layer: `client/src/api/analytics.api.js` follows `client/src/api/cost.api.js`
- Role-gated response: check `member.scrumRole` in service, strip or include fields before serialization — same as `getCostBreakdown` COST-06 pattern
- Spanish UI: labels, error messages, and navigation text match existing UI language

### Integration Points
- `sprints.service.completeSprint()` — replace the TODO comment with `await snapshotSprintMetrics(sprintId, tx)` inside the transaction
- `client/src/pages/TimePage.jsx` — add `dateFrom`/`dateTo` as query params to `getProjectTimeLogs` API call; move `logs.filter()` to server-side `where` clause
- `server/src/app.js` — add Phase 5 route block: `app.use('/api', analyticsRoutes)`
- `client/src/components/layout/Sidebar.jsx` — append `{ to: /projects/${project.id}/analytics, label: 'Analíticas' }` after Costo entry
- `client/src/App.jsx` — add route `/projects/:id/analytics` → `AnalyticsPage`

### Schema State at Phase 5 Start
- Task has: `storyPoints`, `committedAt`, `firstReviewPassedAt`, `status` (DONE gate enforced)
- Sprint model exists with full lifecycle; `completeSprint` has TODO placeholder at line ~187
- No `SprintMetric` model yet — Phase 5 migration adds it
- `CompanyMember` has `hourlyRate`, `currency` (Phase 4) — analytics does NOT need these fields

</code_context>

<specifics>
## Specific Ideas

- AnalyticsPage route: `/projects/:id/analytics` — consistent with existing `/projects/:id/cost`, `/projects/:id/time`
- Bar chart: recharts `BarChart` with two `Bar` components — one for committed story points, one for completed. Grouped layout (`barCategoryGap`). X-axis = developer names (abbreviated if long).
- `getCumulativeAnalytics` endpoint: implement server-side in Phase 5 (reads `SprintMetric` rows for a user across all COMPLETED sprints) but no UI consumer in Phase 5 — available for Phase 6.
- `TimePage.jsx` fix scope: add `dateFrom`/`dateTo` as query params to the time logs endpoint; server filters via Prisma `where: { startedAt: { gte, lte } }`. Client-side `reduce` for user totals display is fine — only the fetch-all-and-filter-dates pattern is the anti-pattern to eliminate.

</specifics>

<deferred>
## Deferred Ideas

- Cumulative/trend charts (multi-sprint history view) — `getCumulativeAnalytics` endpoint is built in Phase 5 but no UI; deferred to Phase 6
- Socket-triggered analytics refresh (re-fetch on `task:updated`) — D-07 defers to load-on-mount; revisit if users request live updates

</deferred>

---

*Phase: 05-productivity-analytics*
*Context gathered: 2026-04-20*
