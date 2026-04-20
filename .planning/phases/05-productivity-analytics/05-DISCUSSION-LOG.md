# Phase 5: Productivity Analytics — Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-20
**Phase:** 05-productivity-analytics
**Areas discussed:** AnalyticsPage layout, Navigation, Active sprint freshness

---

## AnalyticsPage Layout

### Developer arrangement

| Option | Description | Selected |
|--------|-------------|----------|
| Developer rows | Table — one row per dev, 3 KPI columns inline | ✓ |
| Profile cards | Larger card per dev with inline bar chart | |
| Tabs per developer | One tab per developer name | |

**User's choice:** Developer rows table

---

### Bar chart placement

| Option | Description | Selected |
|--------|-------------|----------|
| Below the table | One grouped bar chart for whole team, below rows table | ✓ |
| Inline in each row | Small sparkbar per dev inside their row | |
| Skip chart for now | Table only, chart deferred to Phase 6 | |

**User's choice:** Below the table (recharts BarChart, X-axis = developers, two bars per dev)

---

### Sprint selector

| Option | Description | Selected |
|--------|-------------|----------|
| Same as CostPage | ACTIVE + COMPLETED, defaults to active | ✓ |
| All sprints incl PLANNING | Forward-looking | |
| No selector — active only | Always shows ACTIVE sprint | |

**User's choice:** Same as CostPage pattern

---

### Empty state (ACTIVE sprint, no tasks DONE yet)

| Option | Description | Selected |
|--------|-------------|----------|
| Show zeroed rows | Developers listed with 0/0%/0% — same structure | ✓ |
| Empty state message | Placeholder text | |
| Hide table section | Table appears once ≥1 task DONE | |

**User's choice:** Show zeroed rows

---

### Metric column labels

| Option | Description | Selected |
|--------|-------------|----------|
| Velocidad / Compromiso / Calidad | Full Spanish | |
| Keep in English | Velocity / Commitment / Quality | |
| Mixed — Claude decides | Follow CostPage label conventions | ✓ |

**User's choice:** Claude's discretion — follow CostPage label conventions

---

## Navigation

| Option | Description | Selected |
|--------|-------------|----------|
| New sidebar link 'Analíticas' | After Costo in per-project sidebar | ✓ |
| From SprintPage | Sub-view of sprint, no sidebar link | |
| Both | Sidebar + SprintPage link | |

**User's choice:** New sidebar link, route `/projects/:id/analytics`

---

## Active Sprint Freshness

| Option | Description | Selected |
|--------|-------------|----------|
| Load on page open | Fetch on mount, no auto-refresh | ✓ |
| Manual refresh button | User-triggered re-fetch | |
| Socket-triggered | Re-fetch on task:updated events | |

**User's choice:** Load on page open — consistent with CostPage behavior

---

## Claude's Discretion

- KPI column label text (Spanish abbreviations vs full words)
- Loading skeleton style
- Whether to wire store refresh on `sprint:metricsSnapshotted` socket event

## Deferred Ideas

- Cumulative trend charts (multi-sprint history) — Phase 6
- Socket-triggered analytics refresh — revisit if users request live updates
