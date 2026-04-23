# SGestion — Project State

**Last updated:** 2026-04-20T22:00:00Z
**Milestone:** v1 Beta

---

## Current Position

| Field | Value |
|-------|-------|
| Current Phase | 5 |
| Active Phase | Phase 5: Productivity Analytics — COMPLETE |
| Current Plan | All 5 plans complete |
| Overall Status | Phase 1 complete (human-verified 2026-04-18). Phase 2 complete (human-approved 2026-04-18). Phase 3 complete (executed 2026-04-19 — 7/7 plans, tests green). Phase 4 complete (2026-04-20 — 5/5 plans, all 8 cost tests green, human checkpoint passed). Phase 5 complete (2026-04-20 — 5/5 plans, 58 tests green, human-approved). |
| Phases Complete | 5 of 5 |

```
Progress: [########################################] 100%
Phase 1 [##########] Phase 2 [##########] Phase 3 [##########] Phase 4 [##########] Phase 5 [##########]
```

---

## Completed Phases

| Phase | Completed | Notes |
|-------|-----------|-------|
| Phase 1: Foundation | 2026-04-18 | 7/7 plans, human-verified — permissions.js, company/team hierarchy, auth fixes |
| Phase 2: Sprint Core | 2026-04-18 | 8/8 plans, human-approved — Scrum roles, sprint lifecycle, backlog, story points |
| Phase 3: Quality Gates | 2026-04-19 | 7/7 plans executed + UAT complete (10/10 pass) — bug fix: AppLayout now loads currentProject |
| Phase 4: Estimation & Cost | 2026-04-20 | 5/5 plans, all 8 cost tests green, human checkpoint passed — CostPage, rate management, COST-06 server-side stripping |
| Phase 5: Productivity Analytics | 2026-04-20 | 5/5 plans, 58 tests green, human-approved — SprintMetric snapshot, analytics service, AnalyticsPage with recharts |

---

## Planning Documents

| Document | Path | Purpose |
|----------|------|---------|
| Project context | `.planning/PROJECT.md` | Core value, constraints, key decisions, out of scope |
| Requirements | `.planning/REQUIREMENTS.md` | 39 v1 requirements with IDs and traceability table |
| Roadmap | `.planning/ROADMAP.md` | Phase structure, success criteria, technical tasks, risks |
| Research summary | `.planning/research/SUMMARY.md` | Stack analysis, competitive gap, suggested phase structure |
| Architecture | `.planning/research/ARCHITECTURE.md` | 6-stage build order, schema extensions, data flow patterns |
| Pitfalls | `.planning/research/PITFALLS.md` | 14 pitfalls, 5 critical — phase-specific mitigations |
| Config | `.planning/config.json` | mode: yolo, granularity: fine, executor: opus |

---

## Key Decisions

| Decision | Rationale | Status |
|----------|-----------|--------|
| Phase 1 is a hard gate | `permissions.js` consolidation must precede all new service modules; one missed file = silent privilege escalation | Locked |
| Separate `scrumRole` nullable column, not `ALTER TYPE` extension | PostgreSQL enum extensions are irreversible; nullable column allows safe rollback | Locked |
| DoD snapshotted at sprint ACTIVE transition, not at task creation | Retroactive template changes must not affect in-progress tasks | Locked |
| `assertDodAcClear()` shared utility called by all 3 DONE code paths | Quality gate bypass via `updateTask` or `reorderTasks` would corrupt analytics | Locked |
| Sprint race condition resolved via partial unique index | `CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE'` — atomic enforcement at DB level | Locked |
| Cost data stripped server-side for DEVELOPER role | Client-side hiding alone is insufficient; rates and totals must not appear in API response body for non-SM/PO callers | Locked |
| SprintMetric snapshot inside completion transaction | Crash between COMPLETED status and snapshot would leave a sprint with no historical metrics | Locked |
| Row-level tenant isolation (`companyId` filter), not schema-per-tenant | Beta scale on single Railway PostgreSQL; Prisma does not support dynamic schema switching | Locked |
| `requireSameCompany()` in every service accepting `projectId` | Project membership alone does not prove company boundary; guard must be explicit at service layer | Locked |
| Analytics: on-demand for ACTIVE sprints, snapshot reads for COMPLETED | Avoids O(sprints × devs × tasks) join cost as history grows; `SprintMetric` table is an index scan | Locked |
| Quality pass rate computed from `firstReviewPassedAt` timestamp, not live AC state | AC items can be modified after snapshot; timestamp is immutable and records the historical truth | Locked |
| Two new client packages only: `recharts`, `date-fns` | All other capabilities (dnd-kit, Socket.IO, Zod, Zustand) already in codebase | Locked |
| `emitToProject(projectId, event, data)` wrapper for all Socket.IO emits | Prevents room name fragmentation; all events use `project:${projectId}` canonical room | Locked |
| `server/src/lib/enums.js` mirrors Prisma enums | Prevents enum drift across schema, controller Zod schemas, and client constants | Locked |

---

## Pitfalls to Watch

These are the highest-risk issues from `.planning/research/PITFALLS.md`. Review before starting each phase.

### Phase 1 Specific

- **CRITICAL — Partial permissions consolidation:** After extracting `permissions.js`, grep for `function getMember` and `function requireMember` in all 6 existing service files. Do not declare INFR-01 complete until grep returns zero results outside `lib/permissions.js`.
- **CRITICAL — `requireSameCompany` omission:** Every service function that accepts a `projectId` URL param must call `requireSameCompany(project, requestingUser)` after loading the project. One missing call = cross-tenant data leak.
- **MODERATE — Refresh token rotation breaks clients:** The rotation response must include the new refresh token. If the client stores only the old token, all sessions expire on next refresh. Update client storage atomically with the new token.
- **MODERATE — VIEWER enforcement must land in Phase 1:** Adding Scrum roles on top of an unenforced VIEWER creates two overlapping security holes. `requireNotViewer` must be part of the `permissions.js` extraction task.

### Phase 2 Specific

- **CRITICAL — Sprint partial unique index:** `CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE'` must be in the Phase 2 Sprint migration. This cannot be added retroactively without risk of concurrent requests slipping through.
- **MODERATE — Scrum role migration irreversibility:** Do not use `ALTER TYPE ProjectRole ADD VALUE`. Use a separate nullable `scrumRole ScrumRole?` column on `ProjectMember`.
- **MODERATE — Story point locking:** `storyPoints` must be rejected at the service layer when the task's sprint is ACTIVE. DEVELOPER role cannot modify points after sprint starts.
- **MINOR — Enum drift:** `SprintStatus` and `ScrumRole` must be added to `server/src/lib/enums.js` and `client/src/constants/enums.js` in the same migration.

### Phase 3 Specific

- **CRITICAL — Quality gate bypass via multiple code paths:** `assertDodAcClear(taskId, tx)` must be called in: (1) `updateStatus`, (2) `updateTask` when body includes `status`, (3) `reorderTasks` when destination is DONE column. No inline implementations — single shared utility only.
- **CRITICAL — DoD snapshot timing:** `TaskDodCompletion` records are created inside the `startSprint` transaction (PLANNING → ACTIVE), not when the task is created. Template edits after sprint start must not propagate to in-progress tasks.
- **MODERATE — No optimistic update for DONE transitions:** The drag-to-DONE card must not move until server confirms. Display 422 gate rejection prominently.
- **MODERATE — PO role required for AC confirmation:** `acceptance.service.markPassed()` must call `requireProductOwner(member)`. Developers cannot approve their own work.

### Phase 4 Specific

- **CRITICAL — Server-side role stripping for cost data:** The `/cost` endpoint must strip `hourlyRate`, `estimatedCost`, `actualCost` from the response when caller has DEVELOPER `scrumRole`. Client-side conditional rendering is not sufficient.
- **MINOR — Cost aggregation is server-side:** The cost module returns pre-computed JSON per developer. It must not return raw `TimeLog` arrays for client aggregation.

### Phase 5 Specific

- **CRITICAL — Snapshot inside transaction:** `snapshotSprintMetrics(sprintId, tx)` is called inside `prisma.$transaction` in `completeSprint`. If called outside the transaction, a server crash between COMPLETED and snapshot produces a sprint with no historical metrics.
- **CRITICAL — Prisma aggregate queries only:** The analytics service must use `prisma.task.groupBy` or `prisma.task.aggregate` — never `prisma.task.findMany` followed by JavaScript array filtering. This is the `TimePage.jsx` anti-pattern; do not repeat it.
- **MODERATE — Quality pass rate uses `firstReviewPassedAt`, not live AC state:** The snapshot computes `qualityRate` from the timestamp recorded when all AC were first passed. Live AC state is mutable after the fact; the timestamp is not.

---

## Accumulated Context

### Codebase State at Project Start

- 6 service files with copy-pasted `getMember`/`requireMember` helpers — consolidation is Phase 1's first task
- VIEWER role: defined in schema, enforced nowhere — fix in Phase 1 alongside `permissions.js`
- Refresh token: not rotated on use, hardcoded 7-day expiry — fix in Phase 1 (INFR-04)
- No `@@index` directives in Prisma schema — add in Phase 1 (INFR-02)
- Zero tests — new features must not worsen the test gap; write explicit tests for gate behaviors
- Socket.IO rooms (`project:${projectId}`) wired, emits not yet active — wire progressively from Phase 2 onward
- `TimePage.jsx` fetches all time logs and filters in client — anti-pattern to fix in Phase 5

### Architecture Constraints

- No shared code between `server/` and `client/` workspaces — enums must be mirrored manually
- Service-layer authorization pattern: membership check at start of every exported service function
- Zod validation in controllers; no runtime validation on client
- `prisma.$transaction()` required for sprint state transitions with side effects

### Net-New Dependencies

| Package | Side | Purpose | When |
|---------|------|---------|------|
| `recharts ^2.12.0` | client | Analytics bar chart and KPI cards | Phase 5 |
| `date-fns ^3.6.0` | client | Sprint date math | Phase 5 |

No new server dependencies required.

---

## Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260423 | Fix SprintPage — show planning sprint after creation, fix PO button visibility | 2026-04-23 | 6815d75 | [260423-sprintpage-planning-fix](.planning/quick/260423-sprintpage-planning-fix/) |

---

## Blockers

None currently.

---

## Todos Before Phase 1 Begins

- [ ] Verify Railway PostgreSQL version supports partial unique index syntax (`CREATE UNIQUE INDEX ... WHERE status = 'ACTIVE'`)
- [ ] Decide whether to retain or remove the existing `role ProjectRole` column on `ProjectMember` after `scrumRole` migration completes (recommendation: retain during Phase 2 and 3, deprecate in a follow-up migration)
- [ ] Confirm `recharts ^2.12.x` is current at npm before Phase 5 install

---

## Session Continuity

**Next action:** All 5 v1 phases complete. v1 Beta is shippable. Next: v2 requirements (REPT, NOTF, COLB, AUTH) or deploy prep.

**Context to restore if session interrupted:**
- Phase 1 fully complete and human-verified (2026-04-18)
- Phase 2 fully complete and human-approved (2026-04-18) — Scrum roles, sprint lifecycle, backlog, story points
- Phase 3 fully complete (2026-04-19) — 7/7 plans executed, tests green
- Phase 4 fully complete (2026-04-20) — 5/5 plans, all 8 cost tests green, human checkpoint passed
- Phase 5 fully complete (2026-04-20) — 5/5 plans, 58 tests green, human-approved
  - SprintMetric model + `@@unique([sprintId, userId])` in schema
  - snapshotSprintMetrics called INSIDE completeSprint transaction (ANLT-05)
  - analytics.service.js: groupBy/aggregate only — zero findMany (anti-pattern avoided)
  - DEVELOPER role gate: server-side row filtering in getSprintAnalytics
  - AnalyticsPage.jsx: sprint selector, 3 KPI cards, developer table, recharts BarChart (h-[300px])
  - GET /api/projects/:projectId/analytics + /cumulative both live
- Key constraint: `assertDodAcClear()` on ALL 3 DONE code paths (updateStatus, updateTask, reorderTasks)
- Key constraint: DoD snapshot inside startSprint transaction, not at task creation
- Key constraint: cost fields stripped server-side for DEVELOPER role (COST-06)
- Key constraint: SprintMetric snapshot inside completeSprint transaction, not after (ANLT-05)

---

*State initialized: 2026-04-17*
