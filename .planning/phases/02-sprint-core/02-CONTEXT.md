# Phase 2: Sprint Core — Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 2 delivers: Scrum role assignment, sprint lifecycle (PLANNING → ACTIVE → COMPLETED), an ordered product backlog, and story points. A Scrum team can create a sprint, plan it with tasks from the backlog, start it, complete it, and track story points per task.

New capabilities only — no Phase 1 code is modified except to extend `permissions.js` with `scrumRole`-based guards.

</domain>

<decisions>
## Implementation Decisions

### Board / Sprint View Architecture

- **D-01:** `BoardPage` is repurposed as `SprintPage`. The existing route `/projects/:id/board` becomes the sprint Kanban view. No separate "board" route coexists.
- **D-02:** `BACKLOG` is retired as a Kanban column on the sprint view. Sprint Kanban shows only: TODO → IN_PROGRESS → IN_REVIEW → DONE. Tasks with `sprintId = null` live exclusively in `BacklogPage`.
- **D-03:** When no sprint is ACTIVE, `SprintPage` shows an empty state with a "Create/Start Sprint" CTA — visible to SCRUM_MASTER role only. Non-SM members see a read-only empty state message.
- **D-04:** Backlog = tasks where `sprintId IS NULL`, regardless of `TaskStatus`. Existing tasks with `status = 'BACKLOG'` and `sprintId = null` appear in the backlog naturally — no data migration needed.

### Navigation Structure

- **D-05:** Per-project sidebar links after Phase 2: **Sprint**, **Backlog**, **Bugs**, **Tiempo** — in that order. "Tablero" is replaced by "Sprint". "Backlog" is added as a new link.
- **D-06:** Sidebar is static links only — no sprint name or goal shown in the nav. Sprint name/goal lives in the `SprintHeader` component on the SprintPage.

### Scrum Role Assignment

- **D-07:** Scrum role assignment lives at a new route: `/projects/:id/settings` with a Members tab. Each row shows the member name, current `ProjectRole`, and a `ScrumRole` dropdown.
- **D-08:** Only `ProjectRole.OWNER` and `ProjectRole.ADMIN` can assign/change Scrum roles. This uses the existing `requireOwnerOrAdmin` guard — avoids the bootstrapping problem where a SCRUM_MASTER must already exist before anyone can be assigned SM.
- **D-09:** Default `scrumRole` for migrated members: OWNER → SCRUM_MASTER, ADMIN → PRODUCT_OWNER, MEMBER → DEVELOPER, VIEWER → VIEWER (as specified in ROADMAP technical tasks).

### Backlog UX

- **D-10:** `BacklogPage` is a vertical ordered list (not a Kanban board). Uses `@dnd-kit/sortable` (already in codebase) for drag-to-reorder priority.
- **D-11:** Moving a task from backlog to sprint is a per-card **"Add to sprint" button/dropdown** — not cross-page drag-and-drop. Button appears on each backlog task card. If multiple sprints in PLANNING exist, a sprint picker dropdown appears; otherwise it targets the active/only PLANNING sprint.
- **D-12:** `BacklogPage` is accessible to all project members (read). Only PRODUCT_OWNER can drag-reorder or move tasks to a sprint (write actions gated server-side by `requireProductOwner`).

### Sprint Lifecycle

- **D-13:** Sprint start/complete controls live in `SprintHeader.jsx`. These are **non-optimistic** — UI state does not update until server confirms the transition. Failure messages are shown inline in the header (not a toast that can be missed).
- **D-14:** Story points field (`storyPoints Int?`) appears in the existing `TaskDetail` drawer alongside the existing `estimatedHours` field. Story points are locked (server-side 422) when the task's sprint is ACTIVE.

### Claude's Discretion

- Sprint create form fields (name, goal, startDate, endDate) — layout and validation UX deferred to planner.
- Backlog task card information density (which fields to show in the ordered list) — deferred to planner.
- Sprint history / COMPLETED sprint list UI — not in Phase 2 scope; only PLANNING and ACTIVE sprints are surfaced in this phase.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning & Requirements
- `.planning/ROADMAP.md` §Phase 2 — Full technical task list, success criteria, risks/pitfalls
- `.planning/REQUIREMENTS.md` — ROLE-01..05, SPRT-01..05, BKLG-01..04 acceptance criteria
- `.planning/STATE.md` — Key decisions table (locked constraints)

### Critical Constraints (from STATE.md and CLAUDE.md)
- `CLAUDE.md` — Sprint race condition (SPRT-02), scrumRole column approach, non-optimistic transitions, emitToProject wrapper, enum mirroring rule

### Existing Code (must read before planning client tasks)
- `client/src/components/kanban/KanbanBoard.jsx` — DnD setup to reuse/adapt for SprintPage
- `client/src/components/layout/Sidebar.jsx` — Nav links to update
- `client/src/pages/BoardPage.jsx` — File to rename/repurpose as SprintPage
- `client/src/constants/enums.js` — Must add ScrumRole, SprintStatus here
- `server/src/lib/permissions.js` — Must extend with scrumRole-based guards
- `server/prisma/schema.prisma` — Current schema state before Phase 2 migrations

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `@dnd-kit/core` + `@dnd-kit/sortable`: Already wired in `KanbanBoard.jsx` — `BacklogPage` drag-to-reorder can use `SortableContext` + `useSortable` directly without new dependencies
- `TaskDetail.jsx`: Existing task drawer — add `storyPoints` field here alongside existing `estimatedHours`
- `KanbanColumn.jsx` + `TaskCard.jsx`: Sprint Kanban reuses these components filtered to `task.sprintId === activeSprintId`

### Established Patterns
- Module pattern: `routes → controller → service` in `server/src/modules/<feature>/`
- Authorization: first action in every service function calls appropriate guard from `permissions.js`
- Zustand stores: one store per domain (useTaskStore, useLabelStore) — new ones follow the same pattern
- API layer: `client/src/api/<domain>.api.js` — new sprints.api.js and backlog.api.js follow this pattern

### Integration Points
- `Sidebar.jsx` — add Sprint + Backlog links, remove Tablero
- `server/src/app.js` — register `/api/sprints` and `/api/backlog` routes
- `permissions.js` — add `requireScrumMaster`, update `requireProductOwner`, `requireNotViewer` to use `scrumRole` field
- `tasks.service.js` — add `sprintId` filter for backlog query; lock `storyPoints` when sprint is ACTIVE

### Schema State at Phase 2 Start
- Task has `estimatedHours Float?` but no `sprintId`, `storyPoints`, `committedAt`, `completedAt`
- ProjectMember has `role ProjectRole` but no `scrumRole`
- No Sprint model exists
- TaskStatus.BACKLOG exists as enum value (used by tasks in backlog — kept as-is, just not shown as Kanban column)

</code_context>

<specifics>
## Specific Ideas

- Sprint Kanban columns (after retiring BACKLOG): TODO, IN_PROGRESS, IN_REVIEW, DONE — 4 columns matching Scrum task flow
- "Add to sprint" button: if only one sprint in PLANNING/ACTIVE, one-click; if multiple, dropdown picker
- Project Settings route: `/projects/:id/settings` — new page, Members tab as first/only tab in Phase 2

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 02-sprint-core*
*Context gathered: 2026-04-18*
