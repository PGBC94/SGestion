# Research Summary — SGestion Scrum SaaS

**Synthesized:** 2026-04-17
**Sources:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md
**Overall Confidence:** HIGH (all findings grounded in existing codebase analysis + established patterns)

---

## Executive Summary

SGestion is a Scrum-first project management SaaS built on an existing Node.js/Express/Prisma/PostgreSQL + React/Vite/Zustand monorepo. The core challenge is not building from scratch but extending a working codebase that already has Kanban, task management, real-time Socket.IO, and drag-and-drop — while adding the multi-tenant company boundary, sprint lifecycle, enforced quality gates (AC + DoD), and per-developer productivity analytics that define its differentiation.

The recommended approach is additive: only 2 net-new client packages (`recharts` for charts, `date-fns` for sprint date math) and no new server packages. The build order is strictly dependency-driven: a permissions refactor must gate everything, followed by multi-tenancy, Scrum roles, sprint lifecycle, quality gates, and analytics in that sequence.

The product's genuine differentiator — enforced Acceptance Criteria + Definition of Done that blocks DONE status server-side — does not exist in any major competitor (Jira, Linear, Shortcut, Plane). Per-developer velocity, commitment rate, and quality pass rate as first-class built-in features fill a confirmed category gap.

---

## Key Findings

### Stack

**Net-new dependencies (only 2):**

| Package | Side | Purpose |
|---------|------|---------|
| `recharts ^2.12.0` | client | Burndown area chart, per-developer bar chart, velocity line chart |
| `date-fns ^3.6.0` | client + server | Sprint date math: day intervals, days-remaining, burndown data generation |

Zero new libraries for: multi-tenancy (app-level `companyId` threading), analytics (Prisma aggregation queries), drag-and-drop (`@dnd-kit` already installed), real-time (Socket.IO already installed), validation (Zod already installed), permissions (consolidate into `permissions.js`).

**Critical gap:** No `@@index` directives in existing schema. Sprint analytics queries on `(sprintId, assigneeId, status)` will full-table-scan without explicit indexes in the first sprint migration.

---

### Features

**Must ship for beta (table stakes):**
1. Sprint CRUD — `PLANNING → ACTIVE → COMPLETED`; one ACTIVE sprint per project
2. Ordered product backlog; move tasks to sprint
3. Task story points (required for all velocity calculations)
4. Scrum roles: SCRUM_MASTER / PRODUCT_OWNER / DEVELOPER
5. Company → Projects → Teams hierarchy (tenant boundary)
6. Acceptance Criteria: structured per-item checklist, not free text
7. Definition of Done: project template + per-task snapshot at sprint start
8. Hard DONE gate: server-side block if any AC or DoD item is incomplete
9. AC review workflow: Developer submits → PO approves/rejects
10. Individual productivity metrics: velocity, commitment rate, quality pass rate
11. Per-sprint productivity dashboard: KPI cards + committed vs. completed bar chart

**Defer without losing core value:** burndown chart, 5-sprint rolling trend, retro auto-summary, radar chart, advanced search/filter.

**Never build:** Gantt, custom statuses, AI estimation, billing, mobile app, public access, Slack/GitHub integrations, email notifications.

**Competitive gap confirmed:** None of Jira, Linear, Shortcut, or Plane enforce AC/DoD at the status transition level. Per-developer velocity and quality metrics are absent from base tiers across all four.

---

### Architecture

**Build order — 6 stages, each a hard gate for the next:**

| Stage | Focus | Key Deliverable |
|-------|-------|----------------|
| 0 | Permissions refactor | `server/src/lib/permissions.js`; update all 6 service files; add DB indexes — **hard gate** |
| 1 | Multi-tenancy foundation | Company, CompanyMember, Team, TeamMember models; Project linked to Company |
| 2 | Scrum roles migration | `scrumRole ScrumRole?` nullable on ProjectMember; updated permission guards |
| 3 | Sprint lifecycle | Sprint CRUD + state machine, backlog ordering, task-to-sprint assignment |
| 4 | Quality gates | AC checklist, DoD template + snapshot, hard DONE gate, AC review workflow |
| 5 | Productivity analytics | SprintMetric snapshot at completion, velocity/commitment/quality dashboard |
| 6 | Real-time wiring | Socket.IO emits for all sprint/task/AC mutations |

**Analytics data strategy:** On-demand Prisma aggregate queries for active sprint; `SprintMetric` table snapshot at sprint COMPLETED (inside completion transaction). Historical views read pre-computed rows.

**Tenant context rule:** Always derived from URL param + DB membership check. Never from JWT payload or client body.

---

### Pitfalls

**Critical — cause rewrites or data leaks:**

1. **Permissions helper explosion** — `getMember` copy-pasted into 6 service files. Adding Scrum modules without consolidating creates 10+ copies; one missed file = silent privilege escalation. Fix: Stage 0 creates `permissions.js`; all 6 existing files updated before any new module. Hard gate.

2. **Tenant isolation gap** — `projectId`-scoped queries do not verify the project belongs to the caller's company. User from Company B can access Company A's sprints by guessing a project ID. Fix: `requireSameCompany()` guard in every service accepting `projectId`.

3. **Quality gate bypass** — `tasks.service.js` has both `updateStatus()`, `updateTask()`, and drag-and-drop reorder — all can set `status: 'DONE'`. Fix: `assertDodAcClear(taskId, tx)` shared utility called by every code path that sets DONE.

4. **Sprint state machine race condition** — check-then-update for "only one ACTIVE sprint" is not atomic. Fix: PostgreSQL partial unique index `ON "Sprint" ("projectId") WHERE status = 'ACTIVE'`.

5. **Analytics computed in JS from raw arrays** — `TimePage.jsx` demonstrates this anti-pattern. Fix: Prisma aggregate queries from day one; endpoint returns pre-computed JSON.

**Moderate pitfalls:** story point inflation + self-AC-approval (lock points at sprint ACTIVE; require PO role for AC confirmation); role migration irreversibility (nullable `scrumRole` alongside existing `role`); DoD template retroactive changes (snapshot DoD to task at sprint start); refresh token rotation absent (fix before beta).

---

## Implications for Roadmap

### Suggested Phase Structure (5 phases)

**Phase 1 — Foundation**
Stages 0 + 1. Permissions refactor (invisible but mandatory) + company/team structure (first user-visible deliverable).
Delivers: Company creation, membership, team management, project-company linkage, permissions consolidated.

**Phase 2 — Sprint Core**
Stages 2 + 3. Roles and sprints are tightly coupled.
Delivers: Scrum role assignment, sprint CRUD, start/complete state machine, backlog ordering, story points.

**Phase 3 — Quality Gates**
Stage 4. The core differentiator deserves its own phase.
Delivers: AC checklist, DoD template + per-task snapshot, DONE gate, AC review workflow.

**Phase 4 — Productivity Analytics**
Stage 5. Reads all prior stages.
Delivers: SprintMetric snapshot, velocity/commitment/quality dashboard, KPI cards, committed vs. completed chart.

**Phase 5 — Real-Time + Polish**
Stage 6 + deferred items.
Delivers: Socket.IO sprint/task/AC emits, burndown chart, search/filter improvements.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack additions | HIGH | Only 2 new packages; all else reuses existing infrastructure |
| Features / competitive gap | HIGH | AC/DoD gap confirmed across all 4 major competitors |
| Architecture / build order | HIGH | Derived from existing codebase patterns + standard Prisma/PostgreSQL tenancy |
| Pitfalls | HIGH | All critical pitfalls have concrete file/line evidence from CONCERNS.md |

**Gaps to address during planning:**
- Verify `recharts ^2.12.x` is current at npm before install
- Confirm Railway PostgreSQL supports partial unique index syntax
- Decide whether to retain or deprecate existing `role` column after `scrumRole` migration
- Burndown chart: Phase 3 or Phase 5 (FEATURES.md defers; can decide at roadmap)

---

*Synthesized: 2026-04-17 | Ready for roadmapper*
