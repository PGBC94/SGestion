---
phase: 04-estimation-cost
plan: "04"
subsystem: client
tags: [cost, api, store, ui, COST-04, COST-05, COST-06]
dependency_graph:
  requires:
    - 04-03-PLAN.md  # GET /api/projects/:id/cost endpoint (server-side)
  provides:
    - client/src/api/cost.api.js
    - client/src/stores/useCostStore.js
    - client/src/pages/CostPage.jsx
  affects:
    - 04-05-PLAN.md  # App.jsx route + Sidebar.jsx nav entry wiring
tech_stack:
  added: []
  patterns:
    - Zustand store with keyed-by-projectId cache (breakdownByProject)
    - Data-driven column visibility via server response key presence (COST-06)
    - Intl.NumberFormat for currency formatting (no external library)
    - Sprint selector defaulting to activeSprint, falling back to project-wide null
key_files:
  created:
    - client/src/api/cost.api.js
    - client/src/stores/useCostStore.js
    - client/src/pages/CostPage.jsx
  modified: []
decisions:
  - "useCostStore sets loading: false in catch block (not only finally) to keep throw semantics for error propagation to CostPage error state"
  - "Sprint selector filters to ACTIVE and COMPLETED only — PLANNING sprints have no time logs"
  - "Totals row in DEVELOPER 3-column view: omits cost columns, shows estimated+actual hours only"
  - "formatCurrency returns em dash for both null and zero amounts — zero rate means no cost data"
metrics:
  duration: "~2 minutes"
  completed: "2026-04-20T11:40:15Z"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 0
---

# Phase 4 Plan 04: Client Layer — cost.api.js, useCostStore.js, CostPage.jsx Summary

Cost breakdown client layer: Zustand store + API utility + full CostPage with data-driven column visibility enforcing COST-06 server-response-gated cost fields.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create cost.api.js and useCostStore.js | dabd871 | client/src/api/cost.api.js, client/src/stores/useCostStore.js |
| 2 | Create CostPage.jsx with sprint selector, KPI cards, and data-driven cost table | cf52b1a | client/src/pages/CostPage.jsx |

## What Was Built

**cost.api.js:** Two exports — `getCostBreakdown(projectId, sprintId)` sends GET `/projects/:id/cost` with optional `sprintId` query param; `updateMemberRate(companyId, userId, data)` sends PATCH `/companies/:id/members/:userId/rate`. Follows sprints.api.js pattern exactly.

**useCostStore.js:** Zustand store with `breakdownByProject` keyed cache, `loading` flag, `fetchBreakdown(projectId, sprintId)` that sets loading before fetch and clears on completion or error, and `clearProject(projectId)` for cache eviction.

**CostPage.jsx:** Full cost breakdown page:
- Sprint selector (`ACTIVE` and `COMPLETED` sprints only, defaults to `activeSprint.id`)
- `hasCostData = breakdown.length > 0 && 'estimatedCost' in breakdown[0]` — no client-side role check (COST-06)
- 6-column table for SM/PO (server returns cost fields), 3-column for DEVELOPER (server strips them)
- KPI summary cards rendered only when `hasCostData` is true
- `Costo Real` coloring: `text-red-400` if over-budget, `text-emerald-400` if under-budget
- Totals row summing all numeric columns
- Loading state: "Cargando costos..."
- Empty state: "Sin datos de costo" with sub-text
- Error state: red banner with retry message
- `formatCurrency` via `Intl.NumberFormat('es', ...)` — no external library
- `formatHours` with 1 decimal and "—" for zero

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None. CostPage reads live data from the server via useCostStore.fetchBreakdown. No hardcoded or placeholder data flows to the UI.

## Threat Surface Scan

No new network endpoints introduced in this plan (client-only). The `hasCostData` check correctly enforces T-4-04-01: cost columns are absent from the DOM entirely (not just hidden via CSS) when the server strips fields for DEVELOPER role.

## Self-Check

### Created files exist
- client/src/api/cost.api.js — FOUND
- client/src/stores/useCostStore.js — FOUND
- client/src/pages/CostPage.jsx — FOUND

### Commits exist
- dabd871 — FOUND
- cf52b1a — FOUND

## Self-Check: PASSED
