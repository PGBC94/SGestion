# Phase 5: Productivity Analytics — Research

**Researched:** 2026-04-20
**Domain:** Server-side analytics aggregation (Prisma groupBy), atomic snapshot-in-transaction, recharts BarChart, role-gated response, TimePage anti-pattern fix
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** AnalyticsPage uses a developer rows table as the primary layout. One row per developer showing: developer name, Velocidad (story pts completed), Compromiso % (commitment rate), Calidad % (quality pass rate). SM/PO sees all rows stacked; DEVELOPER sees only their own row.
- **D-02:** A grouped bar chart (recharts `BarChart`) sits below the table. X-axis = developer names, two bars per developer (committed vs completed story points). Same role filter applies — DEVELOPER sees only their own bars.
- **D-03:** Sprint selector dropdown follows the same pattern as CostPage: shows ACTIVE + COMPLETED sprints, defaults to active sprint, uses existing `useSprintStore` + `sprintsByProject` state.
- **D-04:** When a sprint has no completed tasks yet (ACTIVE sprint, zero tasks DONE): show zeroed rows — developers are listed with 0 velocity, 0% commitment, 0% quality.
- **D-05:** KPI column labels defer to Claude's discretion — follow CostPage convention (Spanish). Suggested: "Velocidad", "Compromiso", "Calidad".
- **D-06:** New sidebar link `Analíticas` added after `Costo`. Final sidebar order: Sprint → Backlog → Bugs → Tiempo → Costo → Analíticas. Route: `/projects/:id/analytics`.
- **D-07:** ACTIVE sprint analytics computed on page load only (fetch on mount). No auto-refresh, no polling.

### Claude's Discretion
- KPI column label text (Spanish abbreviations vs full words) — follow CostPage convention.
- Loading skeleton style — follow CostPage/TimePage loading states.
- `sprint:metricsSnapshotted` Socket.IO emit: planner decides whether to wire a store refresh on this event or keep load-on-mount only.
- `getCumulativeAnalytics` endpoint: build server endpoint but no UI in Phase 5.

### Deferred Ideas (OUT OF SCOPE)
- Cumulative/trend charts (multi-sprint history view) — endpoint built in Phase 5 but no UI; deferred to Phase 6.
- Socket-triggered analytics refresh (re-fetch on `task:updated`) — D-07 defers to load-on-mount.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ANLT-01 | Per-developer sprint velocity: story points completed vs. story points committed at sprint start | Prisma `task.groupBy` by assigneeId, filter `status='DONE'` for velocity SUM, filter `committedAt IS NOT NULL` for committed SUM — confirmed schema has both `storyPoints` and `committedAt` fields |
| ANLT-02 | Per-developer commitment rate: tasks DONE / tasks assigned to developer in sprint | Two Prisma `task.groupBy` or two `task.aggregate` calls per developer: COUNT where status=DONE, COUNT where committedAt IS NOT NULL |
| ANLT-03 | Per-developer quality pass rate: tasks that passed AC review on first submission / total tasks submitted for review | `firstReviewPassedAt IS NOT NULL` = passed on first attempt; need a count of tasks where `status` was ever IN_REVIEW (tasks with rejectionReason OR firstReviewPassedAt NOT NULL = "submitted at least once") |
| ANLT-04 | Combined productivity dashboard: velocity KPI card, commitment rate KPI card, quality pass rate KPI card, and committed vs. completed bar chart per developer | AnalyticsPage.jsx with recharts BarChart, role-conditional rendering matching CostPage pattern |
| ANLT-05 | Sprint metrics snapshotted on sprint completion and stored for historical comparison | `snapshotSprintMetrics(sprintId, tx)` called INSIDE `prisma.$transaction` in `completeSprint` — TODO comment at sprints.service.js line 187 is the insertion point |
</phase_requirements>

---

## Summary

Phase 5 delivers per-developer productivity analytics (velocity, commitment rate, quality pass rate) across an AnalyticsPage and preserves historical data via atomic `SprintMetric` snapshots. All four preceding phases are complete; the codebase is in a known-good state with no blockers.

The technical work divides cleanly into three layers: (1) a Prisma schema migration adding the `SprintMetric` model, (2) server-side analytics module with snapshot logic and two query endpoints, and (3) a client AnalyticsPage mirroring the CostPage pattern with recharts charts.

The critical constraint running through every part of this phase is **Prisma aggregate queries only** — all analytics computations (both in `snapshotSprintMetrics` and in the ACTIVE-sprint live computation) must use `groupBy`/`aggregate`, never `findMany` + JavaScript array filtering. The TimePage.jsx fix is the canonical "before picture" of the anti-pattern being eliminated.

**Primary recommendation:** Mirror the Phase 4 (cost) module structure exactly. The guard sequence, role-gating pattern, store shape, and API layer used in `cost.service.js` / `cost.api.js` / `useCostStore.js` / `CostPage.jsx` are the approved patterns for analytics — copy them rather than inventing new approaches.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| SprintMetric schema + migration | Database/Storage | — | Prisma migration defines the persistent analytics table |
| Snapshot computation on completion | API/Backend (service layer) | Database | Inside `prisma.$transaction` in `sprints.service.completeSprint` |
| ACTIVE sprint live analytics | API/Backend (service layer) | Database | On-demand `task.groupBy` at request time |
| COMPLETED sprint analytics read | API/Backend (service layer) | Database | Direct SprintMetric table read — no recomputation |
| Cumulative analytics endpoint | API/Backend (service layer) | — | Server-side only in Phase 5; no UI consumer yet |
| Role-gated response shaping | API/Backend (service layer) | — | DEVELOPER sees own row only; strip data before serialization |
| AnalyticsPage UI rendering | Browser/Client | — | recharts BarChart + table; role-conditional rendering |
| Sprint selector state | Browser/Client | — | Reuses existing `useSprintStore` — no new store state |
| TimePage.jsx date filter fix | API/Backend (service layer) | Browser/Client | Server adds `dateFrom`/`dateTo` Prisma `where` clause; client removes JS filter |
| Socket.IO emit on completion | API/Backend (service layer) | — | `emitToProject` after `prisma.$transaction` resolves |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | **3.8.1** (latest; ^2.12.0 is the pinned minimum) | BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Bar | Approved in STATE.md; composable React chart components with native SVG, no D3 peer dep management |
| date-fns | **4.1.0** (latest; ^3.6.0 is the pinned minimum) | Sprint date math (format, differenceInDays) | Approved in STATE.md; tree-shakeable, no global import needed |
| Prisma Client | ^6.0.0 (existing) | `task.groupBy`, `sprintMetric.createMany`, aggregate queries | Already installed; `groupBy` is the mandated analytics pattern |
| Zustand | ^5.0.12 (existing) | `useAnalyticsStore` | Already installed; all domain stores follow this pattern |
| Zod | ^3.24.1 (existing) | Controller input validation (sprintId query param) | Already installed; pattern from `cost.controller.js` |
| Vitest | ^4.1.4 (existing) | analytics.test.js test file | Already installed; all server tests use `vitest` |

**Version verification** [VERIFIED: npm registry 2026-04-20]:
- `recharts` latest: **3.8.1** (published recently). The project pinned `^2.12.0` but 3.x is the current major. Use `^2.12.0` as requested in CONTEXT.md decisions to avoid breaking changes from v3 migration. Note v3.x changed some API surface.
- `date-fns` latest: **4.1.0**. The project pinned `^3.6.0`. Use `^3.6.0` as requested.

**Installation:**
```bash
cd client && npm install recharts@^2.12.0 date-fns@^3.6.0
```

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Intl.NumberFormat (built-in) | browser native | Format percentages (commitment%, quality%) | Already used in CostPage for currencies |
| emitToProject (internal) | existing | Socket.IO project room emit | After transaction completes in completeSprint |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| recharts BarChart | Chart.js, Victory, Nivo | recharts is pinned in project decisions — do not substitute |
| Prisma groupBy | Raw SQL via prisma.$queryRaw | groupBy is the mandated pattern; raw SQL bypasses Prisma type safety |
| date-fns | dayjs, Luxon | date-fns already chosen in STATE.md |

---

## Architecture Patterns

### System Architecture Diagram

```
[Client: AnalyticsPage]
       |
       | GET /api/projects/:projectId/analytics?sprintId=xxx
       v
[analytics.routes.js] → authenticate middleware
       |
       v
[analytics.controller.js]
       | validate(sprintIdSchema, req.query)
       v
[analytics.service.js: getSprintAnalytics(sprintId, projectId, userId)]
       |
       ├─ requireSameCompany(project, userId)
       ├─ getProjectMember → requireProjectMember
       ├─ if sprint.status === 'ACTIVE':
       │     task.groupBy(by: ['assigneeId'], where: {sprintId, ...})
       │     → compute velocity, commitment, quality per dev on-demand
       └─ if sprint.status === 'COMPLETED':
             sprintMetric.findMany(where: {sprintId})
             → return stored snapshot rows
       |
       | role gate: if DEVELOPER, filter to own rows only
       v
[JSON response: developer[] with velocity, commitmentRate, qualityRate, committed, completed]
       |
       v
[Client: useAnalyticsStore → AnalyticsPage renders table + recharts BarChart]

─────────────────────────────────────────────────────────────────

[sprints.service.completeSprint]  ← triggered by SM clicking "Complete Sprint"
       |
       v
prisma.$transaction(async (tx) => {
  tx.sprint.update(COMPLETED)
  tx.task.updateMany(non-DONE → backlog)
  await snapshotSprintMetrics(sprintId, tx)  ← INSIDE transaction
})
       |
       v
emitToProject(projectId, 'sprint:metricsSnapshotted', {sprintId})
emitToProject(projectId, 'sprint:completed', {sprintId})

─────────────────────────────────────────────────────────────────

[analytics.service.js: snapshotSprintMetrics(sprintId, tx)]
       |
       ├─ tx.task.groupBy(by: ['assigneeId'], where: {sprintId, status: 'DONE'})
       │     _sum: {storyPoints}  → velocity per dev
       ├─ tx.task.groupBy(by: ['assigneeId'], where: {sprintId, committedAt: {not: null}})
       │     _sum: {storyPoints}  → committed per dev
       │     _count: {_all: true} → tasks committed per dev
       ├─ tx.task.groupBy(by: ['assigneeId'], where: {sprintId, status: 'DONE', committedAt: {not: null}})
       │     _count: {_all: true} → tasks done-and-committed per dev (commitmentRate numerator)
       ├─ tx.task.groupBy(by: ['assigneeId'], where: {sprintId, firstReviewPassedAt: {not: null}})
       │     _count: {_all: true} → quality pass numerator
       ├─ tx.task.groupBy(by: ['assigneeId'], where: {sprintId, OR: [{firstReviewPassedAt:{not:null}},{rejectionReason:{not:null}}]})
       │     _count: {_all: true} → total tasks submitted for review (quality denominator)
       └─ tx.sprintMetric.createMany(data: rows)
```

### Recommended Project Structure

```
server/src/modules/analytics/
├── analytics.routes.js        # GET /projects/:projectId/analytics + GET /projects/:projectId/analytics/cumulative
├── analytics.controller.js    # validate query params, call service
└── analytics.service.js       # getSprintAnalytics(), getCumulativeAnalytics(), snapshotSprintMetrics()

client/src/
├── api/
│   └── analytics.api.js       # getSprintAnalytics(projectId, sprintId), getCumulativeAnalytics(projectId, userId)
├── stores/
│   └── useAnalyticsStore.js   # { analyticsByProject, loading, fetchAnalytics, clearProject }
└── pages/
    └── AnalyticsPage.jsx      # sprint selector + developer table + recharts BarChart

server/tests/
└── analytics.test.js          # Wave 0 stub: ANLT-01..05 test cases (RED state)
```

### Pattern 1: Prisma groupBy for Analytics (Verified)

**What:** Use `task.groupBy` to compute per-developer counts and sums in a single DB round-trip. Results are keyed by `assigneeId`. Multiple groupBy calls cover different WHERE conditions (DONE tasks, committed tasks, quality pass).

**When to use:** Any metric requiring per-developer aggregation. Never replace with `findMany` + JS filter.

```javascript
// Source: prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing
// VERIFIED: tested pattern from cost.service.js in this codebase

// Velocity: sum of storyPoints for DONE tasks per developer
const velocityRows = await tx.task.groupBy({
  by: ['assigneeId'],
  where: {
    sprintId,
    status: 'DONE',
    assigneeId: { not: null },
    storyPoints: { not: null },
  },
  _sum: { storyPoints: true },
})
// Result: [{ assigneeId: 'uid-1', _sum: { storyPoints: 8 } }, ...]

// Committed: sum of storyPoints for committed tasks per developer
const committedRows = await tx.task.groupBy({
  by: ['assigneeId'],
  where: {
    sprintId,
    committedAt: { not: null },
    assigneeId: { not: null },
    storyPoints: { not: null },
  },
  _sum: { storyPoints: true },
  _count: { _all: true },
})

// Task done-and-committed count per developer (commitment rate numerator)
const doneCommittedRows = await tx.task.groupBy({
  by: ['assigneeId'],
  where: {
    sprintId,
    status: 'DONE',
    committedAt: { not: null },
    assigneeId: { not: null },
  },
  _count: { _all: true },
})

// Quality pass: tasks where firstReviewPassedAt IS NOT NULL
const qualityPassRows = await tx.task.groupBy({
  by: ['assigneeId'],
  where: {
    sprintId,
    firstReviewPassedAt: { not: null },
    assigneeId: { not: null },
  },
  _count: { _all: true },
})

// Quality denominator: tasks submitted for review at least once
// (firstReviewPassedAt NOT NULL = passed; rejectionReason NOT NULL = rejected; either = submitted)
const reviewedRows = await tx.task.groupBy({
  by: ['assigneeId'],
  where: {
    sprintId,
    assigneeId: { not: null },
    OR: [
      { firstReviewPassedAt: { not: null } },
      { rejectionReason: { not: null } },
    ],
  },
  _count: { _all: true },
})
```

### Pattern 2: Snapshot createMany Inside Transaction (Verified from codebase)

**What:** Compute all metric maps, then insert via `tx.sprintMetric.createMany` at the end of `snapshotSprintMetrics`. Called from inside the `prisma.$transaction` callback in `completeSprint`.

**When to use:** Sprint completion only — not on demand.

```javascript
// Source: sprints.service.js completeSprint pattern + prisma.$transaction pattern
// VERIFIED: existing codebase at server/src/modules/sprints/sprints.service.js line 178-188

// Inside analytics.service.js
export async function snapshotSprintMetrics(sprintId, tx) {
  // ... run all groupBy queries (see Pattern 1) ...
  // Build per-developer map, compute metrics
  const rows = developers.map((dev) => ({
    sprintId,
    userId: dev.assigneeId,
    velocity: velocityMap[dev.assigneeId] ?? 0,
    committed: committedMap[dev.assigneeId] ?? 0,
    commitmentRate: doneCount / committedCount (or 0 if committedCount === 0),
    qualityRate: passedCount / reviewedCount (or 0 if reviewedCount === 0),
  }))
  if (rows.length > 0) {
    await tx.sprintMetric.createMany({ data: rows, skipDuplicates: true })
  }
}

// Inside sprints.service.js completeSprint (replaces TODO comment)
import { snapshotSprintMetrics } from '../analytics/analytics.service.js'

const result = await prisma.$transaction(async (tx) => {
  const completed = await tx.sprint.update({ where: { id: sprintId }, data: { status: 'COMPLETED' } })
  await tx.task.updateMany({ where: { sprintId, status: { not: 'DONE' } }, data: { sprintId: null, committedAt: null } })
  await snapshotSprintMetrics(sprintId, tx)  // ANLT-05: inside transaction
  return completed
})
```

### Pattern 3: Role-Gated Response (Verified from cost.service.js)

**What:** DEVELOPER role sees only their own row. SM/PO sees all rows. Filter is applied server-side before serialization — same as COST-06 pattern.

**When to use:** `getSprintAnalytics` service function.

```javascript
// Source: cost.service.js getCostBreakdown COST-06 section
// VERIFIED: server/src/modules/cost/cost.service.js lines 101-104

// At the end of getSprintAnalytics:
if (member.scrumRole === 'DEVELOPER') {
  return allRows.filter((row) => row.userId === userId)
}
return allRows
```

### Pattern 4: recharts Grouped BarChart (Verified from docs)

**What:** Two `<Bar>` components (committed vs completed) grouped by developer name on X-axis.

**When to use:** AnalyticsPage committed vs completed chart.

```jsx
// Source: recharts.github.io/en-US/api/BarChart/ [VERIFIED: WebFetch 2026-04-20]
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts'

// data shape:
// [{ name: 'Alice', committed: 8, completed: 6 }, { name: 'Bob', committed: 5, completed: 5 }]

<ResponsiveContainer width="100%" height={300}>
  <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
    <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} />
    <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
    <Tooltip
      contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', color: '#fff' }}
    />
    <Legend />
    <Bar dataKey="committed" name="Comprometido" fill="#6366f1" />
    <Bar dataKey="completed" name="Completado" fill="#10b981" />
  </BarChart>
</ResponsiveContainer>
```

### Pattern 5: TimePage.jsx Fix — Server-Side Date Filter

**What:** Move the client-side `logs.filter()` date range to server-side Prisma `where` clause. Client passes `dateFrom` / `dateTo` as ISO date strings in query params.

**When to use:** `GET /api/projects/:projectId/time-logs` endpoint update.

```javascript
// BEFORE (anti-pattern in TimePage.jsx):
getProjectTimeLogs(projectId)  // fetches ALL logs
const filtered = logs.filter((log) => { /* date comparison */ })

// AFTER: server adds query params
// client/src/api/timeLogs.api.js
export const getProjectTimeLogs = (projectId, params = {}) =>
  api.get(`/projects/${projectId}/time-logs`, { params }).then((r) => r.data)

// server: time-logs.controller.js getProjectTimeLogs
const querySchema = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
})

// server: time-logs.service.js getProjectTimeLogs
// Add optional dateFrom/dateTo to where clause:
where: {
  task: { projectId },
  ...(dateFrom ? { startedAt: { gte: new Date(dateFrom) } } : {}),
  ...(dateTo ? { startedAt: { lte: new Date(dateTo) } } : {}),
}
// NOTE: client-side reduce for userTotals grouping is FINE — only the fetch-all-and-filter-dates is the anti-pattern
```

### Pattern 6: Zustand Analytics Store (Verified from useCostStore.js)

```javascript
// Source: client/src/stores/useCostStore.js [VERIFIED: codebase read]
import { create } from 'zustand'
import * as analyticsApi from '../api/analytics.api.js'

const useAnalyticsStore = create((set) => ({
  analyticsByProject: {}, // { [projectId]: developer[] }
  loading: false,

  fetchAnalytics: async (projectId, sprintId = null) => {
    set({ loading: true })
    try {
      const data = await analyticsApi.getSprintAnalytics(projectId, sprintId)
      set((s) => ({
        analyticsByProject: { ...s.analyticsByProject, [projectId]: data },
        loading: false,
      }))
      return data
    } catch (err) {
      set((s) => {
        const next = { ...s.analyticsByProject }
        delete next[projectId]
        return { analyticsByProject: next, loading: false }
      })
      throw err
    }
  },

  clearProject: (projectId) =>
    set((s) => {
      const next = { ...s.analyticsByProject }
      delete next[projectId]
      return { analyticsByProject: next }
    }),
}))

export default useAnalyticsStore
```

### Anti-Patterns to Avoid

- **JavaScript array filtering for analytics:** `prisma.task.findMany` followed by `.filter((t) => t.status === 'DONE').reduce(...)` — this is the `TimePage.jsx` anti-pattern. Every count and sum MUST go through `groupBy` or `aggregate` at the DB layer.
- **Snapshot outside transaction:** Calling `snapshotSprintMetrics(sprintId)` after `prisma.$transaction` resolves creates a gap where a server crash leaves no historical metrics. The function signature takes `tx` — it cannot be called standalone.
- **Quality rate from live AC state:** Do not query `acceptanceCriteria.passed` for quality rate. Use `task.firstReviewPassedAt IS NOT NULL` — the timestamp is immutable and records the historical truth even if AC items are modified later.
- **Client-side role check for analytics visibility:** Checking `user.scrumRole === 'DEVELOPER'` on the client to decide what to show is insufficient. The server must filter rows before serialization.
- **Recharts inside zero-height container:** `ResponsiveContainer` requires a parent with a defined height (px or % of a sized container). `height="100%"` on ResponsiveContainer without a sized parent renders nothing.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Per-developer SUM of story points | Loop through `findMany` results and accumulate | `task.groupBy` with `_sum: { storyPoints: true }` | Single DB query; N tasks = 1 query not N |
| COUNT of tasks DONE per developer | Filter array in JS | `task.groupBy` with `_count: { _all: true }` + `where: {status:'DONE'}` | Correct at DB level; avoids loading task objects |
| Percentage formatting | Custom format function | `(value * 100).toFixed(1) + '%'` or `Intl.NumberFormat` | Already done in CostPage — reuse |
| Chart tooltips | Custom React component | recharts built-in `<Tooltip>` with `contentStyle` | Already handles positioning, hover state |
| Atomic snapshot | Two-phase approach (update sprint then separately write metrics) | Single `prisma.$transaction` with all writes | Partial failure leaves corrupted state |

**Key insight:** The analytics domain looks complex but is entirely expressible as `groupBy` + `createMany` — no custom aggregation logic needed beyond simple division for rates.

---

## Common Pitfalls

### Pitfall 1: snapshotSprintMetrics Called Outside Transaction (CRITICAL)
**What goes wrong:** SprintMetric rows are NOT written if server crashes after `sprint.update(COMPLETED)` but before the snapshot call. A completed sprint with no metrics is invisible in historical analytics and cannot be recomputed.
**Why it happens:** Treating snapshot as a side-effect to run "after" the main transaction.
**How to avoid:** `snapshotSprintMetrics` takes a `tx` parameter — it is structurally impossible to call without a transaction. The TODO comment in `completeSprint` is already inside the `prisma.$transaction` callback at line 187. Replace only that comment; do not add any code outside the callback.
**Warning signs:** If `snapshotSprintMetrics` has a signature without `tx` parameter — immediate red flag.

### Pitfall 2: JavaScript Array Aggregation (CRITICAL)
**What goes wrong:** Loading all tasks with `findMany` then filtering in JS produces correct results on small datasets but causes N+1 performance issues, excessive memory use, and sets a bad precedent that spreads to other features.
**Why it happens:** Developers are more familiar with JS array methods than Prisma `groupBy` syntax.
**How to avoid:** Every metric computation starts with `task.groupBy(...)`. The `cost.service.js` already demonstrates the correct pattern with `timeLog.groupBy` and `task.groupBy`.
**Warning signs:** Any import of `prisma.task.findMany` inside `analytics.service.js`.

### Pitfall 3: Quality Rate Using Live AC State
**What goes wrong:** `qualityRate` computed from current `acceptanceCriteria.passed` values gives different results if AC items are toggled after the snapshot. Historical sprint metrics become inconsistent across time.
**Why it happens:** Confusing "did this task pass AC review?" with "are all AC items currently checked?"
**How to avoid:** Quality rate formula = `COUNT(tasks WHERE firstReviewPassedAt IS NOT NULL) / COUNT(tasks submitted for review)`. The `firstReviewPassedAt` timestamp is set once in `acceptance.service.approveReview` and never modified.
**Warning signs:** Any join to `AcceptanceCriteria` table in `snapshotSprintMetrics`.

### Pitfall 4: Division by Zero in Rate Calculations
**What goes wrong:** `commitmentRate = doneTasks / committedTasks` throws or returns NaN when no tasks were committed. `qualityRate = passed / reviewed` is undefined when no tasks were reviewed.
**Why it happens:** Sprint can complete with zero committed tasks or zero reviewed tasks.
**How to avoid:** Always guard: `committedCount === 0 ? 0 : doneCommittedCount / committedCount`. Store 0 in `SprintMetric` when denominator is 0 — this is semantically correct (0% commitment if nothing was committed).

### Pitfall 5: ACTIVE Sprint Returns Empty on First Load
**What goes wrong:** AnalyticsPage shows nothing for an ACTIVE sprint where no tasks are DONE yet, even though developers are present. D-04 requires zeroed rows.
**Why it happens:** `task.groupBy` only returns rows where `assigneeId` appears in the result set — developers with zero DONE tasks are absent from groupBy results.
**How to avoid:** For ACTIVE sprint live computation, always start with `projectMember.findMany` to get the developer list, then LEFT JOIN conceptually by merging groupBy results with the developer list, defaulting to 0 for missing entries.

### Pitfall 6: Recharts ResponsiveContainer Height
**What goes wrong:** Chart renders as zero-height element, appearing invisible.
**Why it happens:** `height="100%"` on `ResponsiveContainer` requires the parent element to have an explicit pixel height. Without it, the computed height is 0.
**How to avoid:** Either set `height={300}` directly on `ResponsiveContainer`, or ensure the parent div has `h-[300px]` (Tailwind). The CostPage pattern uses explicit px heights for similar fixed-height sections.

### Pitfall 7: TimePage.jsx Fix Breaks Existing Behavior
**What goes wrong:** Making `dateFrom`/`dateTo` required in the server endpoint causes the existing client call `getProjectTimeLogs(projectId)` (no params) to fail or return an empty set.
**Why it happens:** The query param filter is added without keeping it fully optional.
**How to avoid:** Both `dateFrom` and `dateTo` are optional in the Zod schema (`z.string().datetime().optional()`). When neither is provided, the Prisma `where` clause has no date filter — identical to current behavior. The client-side `reduce` for `userTotals` grouping is NOT the anti-pattern and must be kept.

### Pitfall 8: Missing `@@unique([sprintId, userId])` Guard on SprintMetric
**What goes wrong:** Calling `snapshotSprintMetrics` twice for the same sprint (e.g., retry logic) inserts duplicate rows.
**Why it happens:** `createMany` with `skipDuplicates: false` (default) throws on unique constraint violations.
**How to avoid:** The Prisma schema MUST include `@@unique([sprintId, userId])` on `SprintMetric`. Use `createMany({ ..., skipDuplicates: true })` as the secondary defense. The schema constraint is the primary guard.

---

## Code Examples

### Complete snapshotSprintMetrics skeleton

```javascript
// Source: derived from cost.service.js groupBy pattern + ROADMAP.md Phase 5 spec
// [VERIFIED: all groupBy calls follow prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing]

export async function snapshotSprintMetrics(sprintId, tx) {
  // 1. Get all developers who had tasks in this sprint
  const allTaskDevs = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, assigneeId: { not: null } },
  })
  const developerIds = allTaskDevs.map((r) => r.assigneeId)
  if (developerIds.length === 0) return // no tasks assigned — nothing to snapshot

  // 2. Velocity: story points completed (DONE)
  const velocityRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, status: 'DONE', assigneeId: { not: null }, storyPoints: { not: null } },
    _sum: { storyPoints: true },
  })
  const velocityMap = Object.fromEntries(velocityRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0]))

  // 3. Committed: story points for tasks committed to sprint
  const committedPointRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, committedAt: { not: null }, assigneeId: { not: null }, storyPoints: { not: null } },
    _sum: { storyPoints: true },
  })
  const committedPointMap = Object.fromEntries(
    committedPointRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0])
  )

  // 4. Commitment rate numerator: tasks DONE that were committed
  const doneCommittedRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, status: 'DONE', committedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const doneCommittedMap = Object.fromEntries(
    doneCommittedRows.map((r) => [r.assigneeId, r._count._all])
  )

  // 5. Commitment rate denominator: tasks committed (regardless of DONE)
  const committedTaskRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, committedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const committedTaskMap = Object.fromEntries(
    committedTaskRows.map((r) => [r.assigneeId, r._count._all])
  )

  // 6. Quality pass numerator: tasks where firstReviewPassedAt IS NOT NULL
  const qualPassRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, firstReviewPassedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const qualPassMap = Object.fromEntries(qualPassRows.map((r) => [r.assigneeId, r._count._all]))

  // 7. Quality denominator: tasks submitted for review (passed OR rejected at least once)
  const reviewedRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: {
      sprintId,
      assigneeId: { not: null },
      OR: [{ firstReviewPassedAt: { not: null } }, { rejectionReason: { not: null } }],
    },
    _count: { _all: true },
  })
  const reviewedMap = Object.fromEntries(reviewedRows.map((r) => [r.assigneeId, r._count._all]))

  // 8. Assemble and insert SprintMetric rows
  const data = developerIds.map((uid) => {
    const committedTasks = committedTaskMap[uid] ?? 0
    const doneTasks = doneCommittedMap[uid] ?? 0
    const reviewed = reviewedMap[uid] ?? 0
    const passed = qualPassMap[uid] ?? 0
    return {
      sprintId,
      userId: uid,
      velocity: velocityMap[uid] ?? 0,
      committed: committedPointMap[uid] ?? 0,
      commitmentRate: committedTasks === 0 ? 0 : doneTasks / committedTasks,
      qualityRate: reviewed === 0 ? 0 : passed / reviewed,
    }
  })

  if (data.length > 0) {
    await tx.sprintMetric.createMany({ data, skipDuplicates: true })
  }
}
```

### Prisma Schema: SprintMetric Model

```prisma
// Add to server/prisma/schema.prisma
// Source: ROADMAP.md Phase 5 Technical Tasks item 1
model SprintMetric {
  id             String  @id @default(cuid())
  sprintId       String
  userId         String
  velocity       Int     @default(0)
  committed      Int     @default(0)
  qualityRate    Float   @default(0)
  commitmentRate Float   @default(0)

  sprint Sprint @relation(fields: [sprintId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([sprintId, userId])
  @@index([userId])
}
```

Note: Requires adding `sprintMetrics SprintMetric[]` relation on `Sprint` model and `sprintMetrics SprintMetric[]` on `User` model.

### AnalyticsPage sprint selector (exact CostPage pattern)

```jsx
// Source: client/src/pages/CostPage.jsx [VERIFIED: codebase read]
// Copy this pattern directly for AnalyticsPage sprint selector

const allSprints = sprintsByProject[projectId] ?? []
const selectableSprints = allSprints.filter(
  (s) => s.status === 'ACTIVE' || s.status === 'COMPLETED'
)

// Default to active sprint on mount:
useEffect(() => {
  if (activeSprint && !selectedSprintId) {
    setSelectedSprintId(activeSprint.id)
  }
}, [activeSprint, selectedSprintId])

// Sprint selector JSX — identical to CostPage
<select
  value={selectedSprintId ?? ''}
  onChange={(e) => setSelectedSprintId(e.target.value || null)}
  className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
>
  <option value="">Todos los sprints</option>
  {selectableSprints.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name} {s.status === 'ACTIVE' ? '(activo)' : ''}
    </option>
  ))}
</select>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| TimePage: fetch all + JS filter | Server-side date filter via query params | Phase 5 (this phase) | Eliminates O(n) client memory; scales with time |
| Analytics: JS reduce on findMany | Prisma groupBy aggregate at DB | Phase 5 (this phase) | Single DB round-trip; no memory pressure |
| Sprint metrics: computed on-demand | Snapshot + SprintMetric table read for COMPLETED | Phase 5 (this phase) | O(1) read for completed sprints regardless of history depth |

**Deprecated/outdated:**
- TimePage.jsx `logs.filter()` for date range: replaced by server-side Prisma `where` clause.
- `TODO (Phase 5)` comment in `sprints.service.completeSprint` line 187: replaced with `await snapshotSprintMetrics(sprintId, tx)`.

---

## Existing Code Audit: Integration Points

### 1. `sprints.service.completeSprint` — The Insertion Point

[VERIFIED: server/src/modules/sprints/sprints.service.js lines 178-189]

```javascript
const result = await prisma.$transaction(async (tx) => {
  const completed = await tx.sprint.update({
    where: { id: sprintId },
    data: { status: 'COMPLETED' },
  })
  await tx.task.updateMany({
    where: { sprintId, status: { not: 'DONE' } },
    data: { sprintId: null, committedAt: null },
  })
  // TODO (Phase 5): call snapshotSprintMetrics(sprintId, tx) here  ← REPLACE THIS
  return completed
})
```

The `snapshotSprintMetrics` import and call replaces only that comment line. The surrounding transaction structure is untouched.

### 2. `app.js` — Phase 5 Route Block Location

[VERIFIED: server/src/app.js — Phase 4 block ends at line 80]

```javascript
// ─── Phase 5 routes (Analytics) ──────────────────────────────────────────────
app.use('/api', analyticsRoutes)
```

Goes after the Phase 4 cost routes block, before the socket test endpoint.

### 3. `Sidebar.jsx` — navLinks Array

[VERIFIED: client/src/components/layout/Sidebar.jsx lines 15-21]

```javascript
const navLinks = [
  { to: `/projects/${project.id}/board`, label: 'Sprint' },
  { to: `/projects/${project.id}/backlog`, label: 'Backlog' },
  { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
  { to: `/projects/${project.id}/time`, label: 'Tiempo' },
  { to: `/projects/${project.id}/cost`, label: 'Costo' },
  // ADD: { to: `/projects/${project.id}/analytics`, label: 'Analíticas' },
]
```

### 4. `App.jsx` — Route Addition

[VERIFIED: client/src/App.jsx lines 34-38]

```jsx
// Add after CostPage route:
<Route path="/projects/:id/analytics" element={<AnalyticsPage />} />
```

### 5. `timeLogs.api.js` — TimePage Fix

[VERIFIED: client/src/api/timeLogs.api.js line 4]

Current: `api.get('/projects/${projectId}/time-logs')`
After fix: `api.get('/projects/${projectId}/time-logs', { params })`

The `getProjectTimeLogs` function signature adds an optional `params` object with `dateFrom`/`dateTo`.

---

## Schema Fields Confirmed Available

[VERIFIED: server/prisma/schema.prisma]

Task model has:
- `storyPoints Int?` — velocity numerator (SUM where status=DONE)
- `committedAt DateTime?` — commitment denominator (tasks committed to sprint)
- `firstReviewPassedAt DateTime?` — quality pass rate numerator
- `rejectionReason String?` — quality denominator (tasks that went through review cycle)
- `status TaskStatus` — filter for DONE tasks
- `sprintId String?` — filter for tasks in sprint
- `assigneeId String?` — the groupBy key for per-developer metrics

Sprint model has:
- `status SprintStatus` (PLANNING | ACTIVE | COMPLETED) — determines live vs snapshot read
- No `SprintMetric` relation yet — added by Phase 5 migration

CompanyMember model has `hourlyRate`, `currency` — analytics does NOT use these.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `rejectionReason IS NOT NULL` is a reliable proxy for "task was submitted for review at least once" — i.e., every task that went through IN_REVIEW and was rejected gets a non-null `rejectionReason` | Code Examples (quality denominator) | If some rejection paths leave `rejectionReason=null`, quality denominator undercounts; qualityRate inflates |
| A2 | recharts v2.x API (`<Bar>`, `<BarChart>`, `<ResponsiveContainer>`) is compatible with React 19 | Standard Stack | If incompatible, chart renders fail; upgrade to v3.x required |
| A3 | Vitest mock for `tx.sprintMetric.createMany` follows the same pattern as existing `$transaction` mocks in `sprints.test.js` | Validation Architecture | If tx mock shape differs, Wave 0 tests cannot reach RED state correctly |

**If this table is empty:** All claims in this research were verified or cited — no user confirmation needed. (Three assumptions remain — see above.)

---

## Open Questions

1. **Quality denominator: tasks submitted for review**
   - What we know: `rejectionReason` is set on `tasks.service` when a review is rejected (from Phase 3). `firstReviewPassedAt` is set when all AC are first passed.
   - What's unclear: Is there a task state where a task went through IN_REVIEW but `rejectionReason` was cleared afterward (e.g., subsequent approval)? If so, the `OR [firstReviewPassedAt NOT NULL, rejectionReason NOT NULL]` formula may undercount.
   - Recommendation: Review the Phase 3 `acceptance.service.approveReview` implementation to confirm `rejectionReason` behavior. The snapshot is immutable once written, so the denominator formula only needs to be correct at snapshot time (sprint completion).

2. **recharts v2 vs v3**
   - What we know: npm shows v3.8.1 as latest; STATE.md pins `^2.12.0`. The `^` range allows minor/patch updates within v2. v3.x is a new major with some API changes.
   - What's unclear: Does React 19 have any peer dependency conflicts with recharts v2.12?
   - Recommendation: Install as `recharts@^2.12.0` per locked decision. If peer dependency warnings appear, escalate before proceeding.

3. **Sprint model relation for SprintMetric**
   - What we know: `Sprint` model does not have a `sprintMetrics SprintMetric[]` relation yet.
   - What's unclear: Whether the migration needs the back-relation on `Sprint` or if Prisma allows the FK without the relation field on Sprint.
   - Recommendation: Add `sprintMetrics SprintMetric[]` on Sprint model and `sprintMetrics SprintMetric[]` on User model — Prisma requires both sides of a relation.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Server runtime | Yes | (existing project) | — |
| PostgreSQL | Database | Yes | (Railway, existing) | — |
| recharts | AnalyticsPage chart | Not yet installed | — | None; install in Wave 0 or Wave 1 |
| date-fns | Sprint date math | Not yet installed | — | None; install in Wave 0 or Wave 1 |
| vitest | Server tests | Yes | ^4.1.4 | — |
| Prisma CLI | Schema migration | Yes | ^6.0.0 | — |

**Missing dependencies with no fallback:**
- `recharts@^2.12.0` — must be installed in client before AnalyticsPage is built
- `date-fns@^3.6.0` — must be installed in client before AnalyticsPage is built

**Missing dependencies with fallback:**
- None.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.4 |
| Config file | none — Vitest auto-discovers `server/tests/*.test.js` via package.json scripts |
| Quick run command | `cd server && npm test -- --reporter=verbose analytics.test.js` |
| Full suite command | `cd server && npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ANLT-01 | `snapshotSprintMetrics` writes velocity (SUM storyPoints DONE) per developer | unit | `npm test -- analytics.test.js` | ❌ Wave 0 |
| ANLT-02 | `snapshotSprintMetrics` writes commitmentRate = doneTasks/committedTasks | unit | `npm test -- analytics.test.js` | ❌ Wave 0 |
| ANLT-03 | `snapshotSprintMetrics` writes qualityRate from firstReviewPassedAt, not AC state | unit | `npm test -- analytics.test.js` | ❌ Wave 0 |
| ANLT-04 | `getSprintAnalytics` filters to own rows only for DEVELOPER caller | unit | `npm test -- analytics.test.js` | ❌ Wave 0 |
| ANLT-05 | `completeSprint` calls `snapshotSprintMetrics` inside transaction; no call outside tx | unit | `npm test -- sprints.test.js` (extend existing) | Extend existing |
| ANLT-05 | Missing project returns 404 from `getSprintAnalytics` | unit | `npm test -- analytics.test.js` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `cd server && npm test -- analytics.test.js`
- **Per wave merge:** `cd server && npm test`
- **Phase gate:** Full suite green (50 + new analytics tests) before `/gsd-verify-phase`

### Wave 0 Gaps

- [ ] `server/tests/analytics.test.js` — 6 test cases covering ANLT-01 through ANLT-05
  - Mock shape: `prisma.task.groupBy`, `prisma.sprintMetric.createMany`, `prisma.sprint.findUnique`, `prisma.sprintMetric.findMany`, `prisma.$transaction`
  - Pattern: follows `cost.test.js` structure exactly
- [ ] Extend `server/tests/sprints.test.js` — add one test verifying `completeSprint` invokes snapshot inside transaction (update existing SPRT-04 test to verify `snapshotSprintMetrics` is called)

*(No new test framework required — Vitest is already installed and configured)*

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (inherits existing JWT middleware) | authenticate middleware already wired |
| V3 Session Management | no | not changed |
| V4 Access Control | yes | `requireProjectMember` + role-gated response (DEVELOPER sees own rows only) |
| V5 Input Validation | yes | Zod schema in controller for `sprintId` query param (cuid format) |
| V6 Cryptography | no | no new crypto |

### Known Threat Patterns for Analytics Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Cross-project analytics access | Information Disclosure | `requireSameCompany(project, userId)` + `requireProjectMember` at start of every service function |
| DEVELOPER reads another developer's metrics | Information Disclosure | Server-side row filter: `if (member.scrumRole === 'DEVELOPER') return rows.filter(r => r.userId === userId)` — not client-side |
| Injected sprintId belonging to different project | Tampering | `sprint.projectId` verified against `projectId` param before returning data |
| Snapshot replay (duplicate metrics) | Tampering | `@@unique([sprintId, userId])` on SprintMetric + `skipDuplicates: true` in createMany |

---

## Sources

### Primary (HIGH confidence)
- `server/src/modules/sprints/sprints.service.js` — completeSprint transaction structure, TODO location (line 187)
- `server/src/modules/cost/cost.service.js` — verified role-gating pattern, groupBy usage, stripCostFields shape
- `server/prisma/schema.prisma` — confirmed Task fields: storyPoints, committedAt, firstReviewPassedAt, rejectionReason, assigneeId, sprintId, status
- `client/src/pages/CostPage.jsx` — sprint selector pattern, hasCostData gate, Zustand store consumption
- `client/src/stores/useCostStore.js` — Zustand store shape to replicate
- `client/src/api/cost.api.js` — API layer pattern with optional query params
- `server/src/lib/permissions.js` — confirmed available guards: requireProjectMember, requireSameCompany, requireScrumMaster, requireScrumMasterOrAbove
- `server/src/app.js` — confirmed Phase 4 route block location; Phase 5 block goes after line 80
- `server/tests/cost.test.js` — Vitest mock pattern for prisma, test structure for Wave 0
- `client/src/App.jsx` — confirmed route addition point for /projects/:id/analytics
- `client/src/components/layout/Sidebar.jsx` — confirmed navLinks array insertion point
- `client/src/api/timeLogs.api.js` — confirmed getProjectTimeLogs signature for fix
- `server/src/modules/time-logs/time-logs.service.js` — confirmed getProjectTimeLogs `findMany` (not groupBy) — fix adds server-side where clause

### Secondary (MEDIUM confidence)
- [prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing](https://www.prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing) — groupBy with _count, _sum, where, having — VERIFIED via WebFetch
- [recharts.github.io/en-US/api/BarChart/](https://recharts.github.io/en-US/api/BarChart/) — BarChart props, ResponsiveContainer pattern — VERIFIED via WebFetch

### Tertiary (LOW confidence)
- npm registry: recharts latest = 3.8.1, date-fns latest = 4.1.0 [VERIFIED: npm view 2026-04-20]
- recharts v2/v3 React 19 compatibility [ASSUMED — not tested]

---

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH — recharts and date-fns versions verified against npm registry; all other dependencies are existing installs
- Architecture: HIGH — all integration points verified against actual codebase files; patterns match confirmed working Phase 4 implementation
- Pitfalls: HIGH — derived from CLAUDE.md critical constraints + codebase anti-pattern analysis of TimePage.jsx + confirmed edge cases (division by zero, ResponsiveContainer height)
- Schema: HIGH — schema verified against server/prisma/schema.prisma; all required fields confirmed present

**Research date:** 2026-04-20
**Valid until:** 2026-05-20 (stable Prisma/recharts APIs; project decisions locked)
