# SGestion — Project Roadmap

**Milestone:** v1 Beta
**Granularity:** Fine
**Coverage:** 39/39 v1 requirements mapped
**Last updated:** 2026-04-20

---

## Phases

- [x] **Phase 1: Foundation** — Permissions consolidation, security hardening, and multi-tenant company/team structure
- [x] **Phase 2: Sprint Core** — Scrum roles, sprint lifecycle, backlog management, and story points
- [x] **Phase 3: Quality Gates** — Acceptance Criteria, Definition of Done, DONE gate enforcement, and AC review workflow
- [x] **Phase 4: Estimation & Cost** — Hourly rates, estimated vs. actual cost calculations, and role-gated cost visibility
- [x] **Phase 5: Productivity Analytics** — Per-developer velocity, commitment rate, quality pass rate, and sprint dashboard

---

## Phase Details

### Phase 1: Foundation

**Goal**: The codebase has a single authoritative permissions library and a working multi-tenant hierarchy (Company → Projects → Teams) that all future modules build on.

**Depends on**: Nothing — this is the entry point.

**Requirements**: INFR-01, INFR-02, INFR-03, INFR-04, TENT-01, TENT-02, TENT-03, TENT-04, TENT-05

**HARD GATE**: No Phase 2+ work may begin until INFR-01 is complete and verified. Every subsequent service module imports from `permissions.js`. Partial consolidation is worse than none — one missed service file silently bypasses Scrum role checks.

**Success Criteria** (what must be TRUE when Phase 1 is complete):

1. A user can create a company and invite colleagues by email; invited users appear in the company member list.
2. A company admin can create a team, assign company members to it, and assign the team to a project.
3. Calling any project or task endpoint with credentials from a different company returns HTTP 403 — cross-company access is blocked server-side.
4. No service file outside `server/src/lib/permissions.js` contains a local definition of `getMember`, `requireMember`, or `requireOwnerOrAdmin` — confirmed by grep.
5. A VIEWER project member cannot write tasks, checklist items, bugs, or time logs — `requireNotViewer` is enforced across all write endpoints.
6. Logging out and replaying the old refresh token returns HTTP 401 — token rotation is active and consumed tokens are invalidated.

**Technical Tasks**:

1. Create `server/src/lib/permissions.js` with exported functions: `getProjectMember`, `requireProjectMember`, `requireScrumMasterOrAbove`, `requireProductOwner`, `requireNotViewer`, `getCompanyMember`, `requireCompanyMember`, `requireCompanyAdmin`.
2. Update all 6 existing service files (`projects`, `tasks`, `bugs`, `checklists`, `labels`, `time-logs`) to import from `permissions.js` and remove local helper copies. Grep for residual `getMember` definitions before declaring done.
3. Add `requireNotViewer` guard to every write mutation in the 6 existing service files (INFR-03).
4. Add Prisma schema indexes: `@@index([projectId, status])` on Task, `@@index([sprintId, assigneeId, status])` on Task, `@@index([taskId])` on TimeLog, `@@index([userId])` on ProjectMember. Run migration (INFR-02).
5. Fix refresh token rotation in `auth.service.js`: delete the consumed token and issue a new one inside a `prisma.$transaction`. Fix `refreshTokenExpiresAt()` to derive from `JWT_REFRESH_EXPIRES_IN` env var, not a hardcoded literal (INFR-04).
6. Prisma migration: add `Company`, `CompanyMember`, `Team`, `TeamMember`, `TeamProject` models. Extend `Project` with nullable `companyId` FK. Add `@@index([companyId])` on Project.
7. Create `server/src/modules/companies/` module (routes → controller → service): company CRUD, invite member by email, list company members, list company projects.
8. Create `server/src/modules/teams/` module: team CRUD within a company, add/remove team members, assign team to project.
9. Add `requireSameCompany(project, user)` guard to `permissions.js`. Call it in every service function that accepts a `projectId` parameter to prevent cross-tenant access.
10. Create `client/src/stores/useCompanyStore.js` and `client/src/api/companies.api.js`. Update project navigation to require company context (select company → view its projects).
11. Add `server/src/lib/enums.js` exporting all enum constants (TaskStatus, ProjectRole, CompanyRole). Mirror new enums there as they are added.

**Risks / Pitfalls**:

- **Pitfall 1 (Critical):** Partial consolidation of `permissions.js` — if any of the 6 service files retains a local copy, Scrum role checks added in Phase 2 will be inconsistent. Mitigation: grep for `function getMember` and `function requireMember` before marking complete.
- **Pitfall 2 (Critical):** `requireSameCompany` omitted from one service → cross-tenant data leak. Mitigation: add this guard immediately when the Company model lands; do not defer.
- **Pitfall 8 (Moderate):** Refresh token rotation response must include the new refresh token — if the client is not updated to store the rotated token, all sessions will break on next refresh.
- **Pitfall 14 (Moderate):** VIEWER enforcement must be done here, not deferred to Phase 2, because adding Scrum roles on top of an unenforced VIEWER creates two overlapping security holes.

**Plans:** 7 plans

Plans:
- [x] 01-01-PLAN.md — Create permissions.js and refactor all 6 service files (INFR-01, INFR-03)
- [x] 01-02-PLAN.md — Add database indexes and create server/client enums files (INFR-02)
- [x] 01-03-PLAN.md — Fix refresh token rotation in auth.service.js + client axios update (INFR-04)
- [x] 01-04-PLAN.md — Add Company/Team schema models and run phase1_company_team migration (TENT-01, TENT-03, TENT-04, TENT-05)
- [x] 01-05-PLAN.md — Build companies/ and teams/ server modules + wire requireSameCompany (TENT-01, TENT-02, TENT-03, TENT-04, TENT-05)
- [x] 01-06-PLAN.md — Client company API + Zustand store + ProjectsPage update + vitest scaffolds (TENT-01, TENT-02)
- [x] 01-07-PLAN.md — Gap closure: CR-01 assignToProject cross-company guard, CR-02 removeMember OWNER protection, CR-03 updateLog/deleteLog ownership check + real test assertions (TENT-04, TENT-05, INFR-03)

**UI hint**: yes

---

### Phase 2: Sprint Core

**Goal**: A Scrum team can assign roles, run a sprint from planning to completion, manage an ordered backlog, and track story points.

**Depends on**: Phase 1 (permissions.js consolidated, Company/Team hierarchy in place, `requireSameCompany` guard active).

**Requirements**: ROLE-01, ROLE-02, ROLE-03, ROLE-04, ROLE-05, SPRT-01, SPRT-02, SPRT-03, SPRT-04, SPRT-05, BKLG-01, BKLG-02, BKLG-03, BKLG-04

**Success Criteria** (what must be TRUE when Phase 2 is complete):

1. A project admin can assign Scrum roles (SCRUM_MASTER, PRODUCT_OWNER, DEVELOPER) to project members; role assignments are enforced server-side on all sprint and backlog endpoints.
2. A Scrum Master can create a sprint with a name, goal, start date, and end date; the sprint appears in PLANNING status.
3. A Scrum Master can start a sprint (PLANNING → ACTIVE); attempting to start a second sprint while one is active returns a clear error — only one ACTIVE sprint per project is ever possible.
4. On sprint completion, all non-DONE tasks are automatically returned to the backlog (sprintId set to null), and the sprint moves to COMPLETED.
5. A Product Owner can view the backlog ordered by priority, drag tasks to reprioritize, and move tasks into a sprint; tasks not in any sprint appear in the backlog.
6. Tasks have a story points field; Developers cannot modify story points on tasks in an active sprint.

**Technical Tasks**:

1. Prisma migration: add `ScrumRole` enum (SCRUM_MASTER, PRODUCT_OWNER, DEVELOPER, VIEWER). Add nullable `scrumRole ScrumRole?` field to `ProjectMember` alongside existing `role`. Populate `scrumRole` from existing `role` values: OWNER → SCRUM_MASTER, ADMIN → PRODUCT_OWNER, MEMBER → DEVELOPER, VIEWER → VIEWER.
2. Update `permissions.js` with `requireScrumMaster`, `requireProductOwner`, `requireNotViewer` using `scrumRole` field. Add `server/src/lib/enums.js` entry for ScrumRole.
3. Prisma migration: add `Sprint` model with `@@index([projectId, status])`. Add partial unique index: `CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE'` — this must be in the Sprint migration, not added retroactively. Add `sprintId String?`, `storyPoints Int?`, `committedAt DateTime?`, `completedAt DateTime?` to `Task`. Add `@@index([projectId, sprintId])`, `@@index([assigneeId])` to Task.
4. Create `server/src/modules/sprints/` module: sprint CRUD (ROLE-01/SPRT-01 gated on SCRUM_MASTER or PO), start sprint service (check for active sprint + partial unique index as backstop, transition PLANNING → ACTIVE), complete sprint service (atomic `prisma.$transaction`: set COMPLETED, return non-DONE tasks to backlog, placeholder for analytics snapshot added in Phase 5).
5. Create `server/src/modules/backlog/` module: ordered backlog query (tasks where `sprintId IS NULL`), reorder endpoint (update `order` field), move-to-sprint endpoint (sets `sprintId` and `committedAt`).
6. Add SCRUM_MASTER/PO role guards to sprint state transitions. Add DEVELOPER-role endpoint for working tasks and logging time (ROLE-04). Lock `storyPoints` updates server-side when the task's sprint is ACTIVE.
7. Create `client/src/stores/useSprintStore.js` + `client/src/api/sprints.api.js`.
8. Create `client/src/stores/useBacklogStore.js` + `client/src/api/backlog.api.js`.
9. Create `client/src/pages/BacklogPage.jsx` with drag-to-prioritize using existing `@dnd-kit` infrastructure.
10. Create `client/src/pages/SprintPage.jsx` with active sprint Kanban view (reuse existing Kanban components filtered to current sprint).
11. Create `client/src/components/sprint/SprintHeader.jsx`: sprint status badge, goal display, start/complete controls (non-optimistic — await server confirmation before updating UI).
12. Add `storyPoints` field to the task detail drawer/form.
13. Wire Socket.IO emits in `sprints.service.js` using `emitToProject(projectId, event, data)` wrapper. Emit `sprint:started` and `sprint:completed` to `project:${projectId}` room. Add first task-level emit (`task:updated`) to establish the pattern.

**Risks / Pitfalls**:

- **Pitfall 5 (Critical):** Sprint race condition — the partial unique index on `(projectId) WHERE status = 'ACTIVE'` is non-negotiable. It must be created in the Sprint Prisma migration. Service-layer check provides a friendly error; the DB index is the atomic backstop.
- **Pitfall 7 (Moderate):** Role schema migration is irreversible if done via `ALTER TYPE ... ADD VALUE`. Use a separate `scrumRole` nullable column, not an extension of the existing `ProjectRole` enum.
- **Pitfall 6 (Moderate):** Story point integrity — lock `storyPoints` via a service-layer rejection when the task's sprint is ACTIVE. Record `committedAt` at task-to-sprint assignment time; commitment rate will use this timestamp.
- **Pitfall 11 (Minor):** New `SprintStatus` and `ScrumRole` enum values must be mirrored in `client/src/constants/enums.js` and `server/src/lib/enums.js` simultaneously with the Prisma migration.
- **Pitfall 12 (Minor):** Sprint start/complete transitions are not optimistic — the client must wait for server confirmation before updating state. Do not apply the existing kanban optimistic pattern to these transitions.

**Plans**: 8 plans

Plans:
- [x] 02-01-PLAN.md — Wave 0 test stubs + permissions guards + emitToProject + dual enum update (ROLE-01..05)
- [x] 02-02-PLAN.md — ScrumRole migration: enum + scrumRole column + data seed (ROLE-01)
- [x] 02-03-PLAN.md — Sprint migration: Sprint model + Task extensions + partial unique index (SPRT-01, SPRT-02, SPRT-04, SPRT-05)
- [x] 02-04-PLAN.md — Sprints server module: routes + controller + service + app.js (SPRT-01..04, ROLE-02, ROLE-05)
- [x] 02-05-PLAN.md — Backlog module + storyPoints lock + scrum-role endpoint + register routes (BKLG-01..04, SPRT-05, ROLE-03, ROLE-05)
- [x] 02-06-PLAN.md — Client stores and API layer: useSprintStore + useBacklogStore + sprints.api.js + backlog.api.js (SPRT-01, SPRT-03, BKLG-01..03)
- [x] 02-07-PLAN.md — SprintPage repurpose + SprintHeader with non-optimistic lifecycle controls (SPRT-01..03, ROLE-02)
- [x] 02-08-PLAN.md — BacklogPage + ProjectSettingsPage + TaskDetail storyPoints + App.jsx + Sidebar (BKLG-01..04, ROLE-01, ROLE-03, ROLE-04, SPRT-05)

**UI hint**: yes

---

### Phase 3: Quality Gates

**Goal**: Tasks cannot be marked DONE without all Acceptance Criteria and Definition of Done items confirmed — enforced server-side across every code path.

**Depends on**: Phase 2 (Sprint model and task sprint linkage exist; Scrum roles active for PO AC approval).

**Requirements**: QUAL-01, QUAL-02, QUAL-03, QUAL-04, QUAL-05, QUAL-06

**CRITICAL IMPLEMENTATION CONSTRAINT — Three Code Paths Must Be Gated**:

The `assertDodAcClear(taskId, tx)` utility must be called by ALL three code paths that can set `status = 'DONE'`:
1. `tasks.service.updateStatus()` — `PATCH /api/tasks/:taskId/status`
2. `tasks.service.updateTask()` — `PATCH /api/tasks/:taskId` (general update, can include `status` in body)
3. `tasks.service.reorderTasks()` — drag-and-drop reorder that moves a task into the DONE column

Implementing the gate in only one path invalidates the analytics and defeats the product's core differentiator.

**CRITICAL IMPLEMENTATION CONSTRAINT — DoD Snapshot at Sprint Start**:

DoD items must be snapshotted from the project template to each task at the moment the sprint transitions to ACTIVE — not at task creation. The `TaskDodCompletion` records are created inside the `startSprint` transaction. Template changes after sprint start do not affect in-progress tasks.

**Success Criteria** (what must be TRUE when Phase 3 is complete):

1. Each task shows an Acceptance Criteria checklist; items can be added, edited, and individually marked pass/fail by a Product Owner.
2. A project has a Definition of Done template managed by the Scrum Master; the template is snapshotted to each task when the sprint starts — editing the template after sprint start does not change already-snapshotted tasks.
3. Attempting to set any task to DONE via any endpoint (status update, general update, or drag-and-drop reorder) while any AC or DoD item is incomplete returns HTTP 422 with a descriptive message. This is true for all three endpoints without exception.
4. A Developer can submit a task for AC review (status → IN_REVIEW); a Product Owner can approve or reject the review; rejection returns the task to IN_PROGRESS with a rejection reason.
5. The task detail view shows a pre-submission DoD checklist modal that lets the developer review and complete DoD items before the status update API call is made — the server gate is the authority, the modal is the UX affordance.

**Technical Tasks**:

1. Prisma migration: add `AcceptanceCriteria` model (`taskId`, `description`, `passed`, `order`, `@@index([taskId])`). Add `DodTemplate` model (unique per project). Add `DodItem` model (belongs to template). Add `TaskDodCompletion` model (`taskId`, `dodItemId`, `completed`, `@@id([taskId, dodItemId])`). Add `firstReviewPassedAt DateTime?` field to Task (used for quality pass rate).
2. Create `assertDodAcClear(taskId, tx)` function in `server/src/lib/quality-gate.js`: fetch task's AC items and `TaskDodCompletion` records; throw HTTP 422 if any `passed === false` on AC or any `completed === false` on DoD.
3. Integrate `assertDodAcClear` into `tasks.service.updateStatus()`, `tasks.service.updateTask()` (when body includes `status`), and `tasks.service.reorderTasks()` (when destination column is DONE). All three must call the same utility — no inline logic.
4. Create `server/src/modules/acceptance/` module: CRUD for AC items per task; `updateItem(acId, userId, data)` when data.passed requires PO role; `submitForReview(taskId)` transitions task to IN_REVIEW (requires DEVELOPER role, task must be in active sprint); `approveReview(taskId)` sets firstReviewPassedAt and returns to IN_PROGRESS (PO only); `rejectReview(taskId, reason)` returns to IN_PROGRESS with reason (PO only).
5. Create `server/src/modules/dod/` module: template CRUD per project (SCRUM_MASTER only); snapshot DoD items to all sprint tasks inside the `startSprint` transaction (extend Phase 2 sprint service — the snapshot happens in the PLANNING → ACTIVE transaction, not at task creation).
6. Record `firstReviewPassedAt = now()` on Task when all AC items are first marked passed (inside `approveReview`) — this is the quality gate integrity field used by Phase 5 analytics.
7. Create `client/src/components/task/AcceptanceCriteria.jsx`: AC list with per-item pass/fail toggle; PO-only controls; submit-for-review button for DEVELOPER role.
8. Create `client/src/components/task/DefinitionOfDone.jsx`: DoD tab content with completion toggle per item. Create `client/src/components/task/DodModal.jsx`: blocking modal before DONE transition; does not use optimistic update — waits for server response, renders 422 message prominently on gate failure.
9. Wire Socket.IO emits for AC state changes: `acceptance:updated` and `review:submitted` to `project:${projectId}` room via `emitToProject` wrapper.

**Risks / Pitfalls**:

- **Pitfall 3 (Critical):** Quality gate bypass via `updateTask` or `reorderTasks` — the shared `assertDodAcClear` utility is the only safe design. Any per-function inline check will be missed somewhere. This is the product's core differentiator; a bypass makes analytics meaningless.
- **Pitfall 9 (Moderate):** DoD template vs. instance confusion — snapshot DoD items into `TaskDodCompletion` at sprint start, not via a FK to the template. Template changes must not propagate to in-progress tasks.
- **Pitfall 12 (Moderate):** DONE transition via drag-and-drop must not use optimistic update. The card must remain in its current column until the server confirms; display the 422 rejection reason in a toast or inline error.
- **Pitfall 6 (Moderate):** PO role required for AC confirmation — Developers cannot approve their own AC. Enforce in `acceptance.service.updateItem` (when passed=true) and `acceptance.service.approveReview` via `requireProductOwner(member)`.

**Plans:** 7 plans

Plans:
- [ ] 03-01-PLAN.md — Wave 0 test stubs: quality-gate.test.js + acceptance.test.js + dod.test.js (QUAL-01..06)
- [ ] 03-02-PLAN.md — Schema migration: AcceptanceCriteria + DodTemplate + DodItem + TaskDodCompletion + Task/Project extensions + db push (QUAL-01..04)
- [ ] 03-03-PLAN.md — quality-gate.js utility + assertDodAcClear in all 3 DONE code paths + getTask include extension (QUAL-04)
- [ ] 03-04-PLAN.md — acceptance/ server module: AC CRUD + review workflow (submit/approve/reject) + register in app.js (QUAL-01, QUAL-05, QUAL-06)
- [ ] 03-05-PLAN.md — dod/ server module: template CRUD + startSprint refactor with atomic DoD snapshot + register in app.js (QUAL-02, QUAL-03)
- [ ] 03-06-PLAN.md — Client API files + AcceptanceCriteria.jsx + DefinitionOfDone.jsx + DodModal.jsx (QUAL-01, QUAL-04, QUAL-05, QUAL-06)
- [ ] 03-07-PLAN.md — TaskDetail tab extension + KanbanBoard non-optimistic DONE + TaskCard IN_REVIEW badge + ProjectSettingsPage DoD tab + DodTemplateManager (QUAL-01, QUAL-02, QUAL-04, QUAL-05, QUAL-06)

**UI hint**: yes

---

### Phase 4: Estimation & Cost

**Goal**: Scrum Masters and Product Owners can see estimated and actual project cost broken down by developer; Developers see hours only.

**Depends on**: Phase 2 (sprint linkage, story points, time logging active); Phase 3 (task completion state reliable via quality gate).

**Requirements**: COST-01, COST-02, COST-03, COST-04, COST-05, COST-06

**CRITICAL IMPLEMENTATION CONSTRAINT — Role-Gated Visibility**:

Cost data (hourly rates and computed cost totals) is visible only to SCRUM_MASTER and PRODUCT_OWNER roles. This must be enforced server-side: the analytics/cost endpoint returns only hours data when the caller has DEVELOPER role, and includes rate and cost fields only when the caller has SM or PO role. Client-side hiding alone is insufficient.

**Success Criteria** (what must be TRUE when Phase 4 is complete):

1. A company admin can set an hourly rate with currency per team member; the rate is stored and can be updated.
2. Each task has an estimated hours field editable during sprint planning; the value is preserved through sprint execution.
3. A project cost view shows estimated cost (sum of estimated hours × developer rate per developer) and actual cost (sum of logged hours × developer rate per developer) — visible only to SCRUM_MASTER and PRODUCT_OWNER.
4. A DEVELOPER accessing the cost endpoint receives hours data only — no rates, no cost totals are returned in the response body.
5. Cost view updates correctly when time logs are added or tasks are re-estimated.

**Technical Tasks**:

1. Prisma migration: add `hourlyRate Decimal?` and `currency String? @default("USD")` fields to `CompanyMember` (rate set per user per company). Add `estimatedHours Float?` field to Task.
2. Create `server/src/modules/cost/` module: `getCostBreakdown(projectId, sprintId, userId)` — loads tasks with `estimatedHours`, joins `TimeLog` for actual hours, joins `CompanyMember` for hourly rates. Returns developer-keyed object: `{ developerId, estimatedHours, actualHours, estimatedCost?, actualCost? }` where cost fields are conditionally included based on caller's Scrum role.
3. Implement server-side role filter in `getCostBreakdown`: call `requireProjectMember(member)`, check `member.scrumRole` — if DEVELOPER, strip `hourlyRate`, `estimatedCost`, `actualCost` from response before serialization.
4. Add `hourlyRate` management endpoint to the companies module (SCRUM_MASTER or company ADMIN only): `PATCH /api/companies/:companyId/members/:userId/rate`.
5. Add `estimatedHours` field to the task create/edit form and sprint planning view.
6. Create `client/src/pages/CostPage.jsx` (or panel on project view): estimated vs. actual hours table per developer; conditionally renders cost columns based on user's Scrum role (role derived from server response, not hardcoded client logic).
7. Wire `estimatedHours` into task detail drawer alongside story points.

**Risks / Pitfalls**:

- **Pitfall (Critical):** Role-gated cost data must be enforced server-side. If the endpoint returns cost data and the client conditionally hides it, a Developer can read cost data from the raw API response. Strip the fields server-side before the response is serialized.
- **Pitfall 13 (Minor):** Cost aggregation must use server-side Prisma aggregate queries, not client-side filtering of raw task arrays. The cost endpoint returns a pre-computed breakdown, not raw time log records.
- **COST-02 note:** Actual hours are tracked via the existing time logging feature (already built). The cost module reads from the `TimeLog` table — no new time tracking infrastructure needed.

**Plans**: 5 plans

Plans:
- [x] 04-01-PLAN.md — Wave 0 test stubs: cost.test.js with 8 cases covering COST-01 through COST-06 (COST-01..06)
- [x] 04-02-PLAN.md — Schema migration: CompanyMember hourlyRate + currency + db push; updateMemberRate on companies module (COST-03)
- [x] 04-03-PLAN.md — Cost server module: cost.routes.js + cost.controller.js + cost.service.js with COST-06 server-side strip + register in app.js (COST-01, COST-02, COST-04, COST-05, COST-06)
- [x] 04-04-PLAN.md — Client layer: cost.api.js + useCostStore.js + CostPage.jsx with data-driven column visibility (COST-04, COST-05, COST-06)
- [x] 04-05-PLAN.md — Navigation wiring: App.jsx route + Sidebar Costo link + ProjectSettingsPage Tarifas tab + human checkpoint (COST-01, COST-03)

**UI hint**: yes

---

### Phase 5: Productivity Analytics

**Goal**: Every team member's sprint velocity, commitment rate, and quality pass rate are visible in a per-sprint dashboard and preserved in historical snapshots.

**Depends on**: Phase 3 (quality pass rate requires `firstReviewPassedAt` field and reliable DONE gate); Phase 4 (story points and estimated hours complete the data picture).

**Requirements**: ANLT-01, ANLT-02, ANLT-03, ANLT-04, ANLT-05

**CRITICAL IMPLEMENTATION CONSTRAINT — Atomic Snapshot in Completion Transaction**:

`SprintMetric` rows must be created inside the `completeSprintTransaction` — the same `prisma.$transaction` that sets sprint status to COMPLETED and returns unfinished tasks to the backlog. The snapshot must not be a separate API call or a background job. If the transaction rolls back, no partial metrics are written.

**Success Criteria** (what must be TRUE when Phase 5 is complete):

1. The sprint analytics page shows per-developer KPI cards: velocity (story points completed vs. committed), commitment rate (tasks DONE / tasks committed), and quality pass rate (tasks that passed AC on first review / total tasks reviewed).
2. A committed vs. completed bar chart is displayed per developer for the current sprint.
3. On sprint completion, `SprintMetric` rows are written atomically inside the completion transaction — historical analytics for completed sprints read from these pre-computed rows, not from live task queries.
4. Historical analytics (across multiple completed sprints) are accessible and show trends per developer without degrading as sprint count grows.
5. A Developer sees their own metrics; a SCRUM_MASTER or PRODUCT_OWNER sees all developers' metrics on the same page.

**Technical Tasks**:

1. Prisma migration: add `SprintMetric` model (`sprintId`, `userId`, `velocity Int`, `committed Int`, `qualityRate Float`, `commitmentRate Float`, `@@unique([sprintId, userId])`, `@@index([userId])`).
2. Create `analytics.service.snapshotSprintMetrics(sprintId, tx)`: inside the sprint completion transaction, compute per-developer: `velocity = SUM(storyPoints) WHERE status='DONE' AND assigneeId=dev`, `committed = SUM(storyPoints) WHERE committedAt IS NOT NULL AND assigneeId=dev`, `qualityRate = COUNT(tasks WHERE firstReviewPassedAt IS NOT NULL) / COUNT(tasks WHERE submittedForReview)`, `commitmentRate = COUNT(tasks WHERE status='DONE') / COUNT(tasks WHERE committedAt IS NOT NULL)`. Use Prisma aggregate queries (GROUP BY equivalent), not JavaScript array filtering. Insert `SprintMetric` rows via `tx.sprintMetric.createMany`.
3. Extend `sprints.service.completeSprint` to call `snapshotSprintMetrics` inside the existing transaction (Phase 2 left a placeholder comment for this call).
4. Create `server/src/modules/analytics/` module: `getSprintAnalytics(sprintId, projectId, requestingUserId)` — for ACTIVE sprints: on-demand computation from Task table; for COMPLETED sprints: read from `SprintMetric` table. `getCumulativeAnalytics(projectId, userId)` — read SprintMetric rows for user across all completed sprints, return time series.
5. Install `recharts ^2.12.0` on client. Install `date-fns ^3.6.0` on client (sprint date math).
6. Create `client/src/stores/useAnalyticsStore.js` + `client/src/api/analytics.api.js`.
7. Create `client/src/pages/AnalyticsPage.jsx`: velocity KPI card, commitment rate KPI card, quality pass rate KPI card, committed vs. completed bar chart per developer (recharts `BarChart`). Role-conditional: DEVELOPER sees own metrics only; SM/PO sees full team.
8. Fix `TimePage.jsx` client-side filtering: move date-range filtering to server-side query parameter; the time log endpoint should return filtered results, not raw arrays for client aggregation.
9. Wire Socket.IO emit on sprint completion: `sprint:metricsSnapshotted` to `project:${projectId}` room so the analytics view refreshes after a sprint is completed.

**Risks / Pitfalls**:

- **Pitfall 4 (Critical):** Analytics computed in JavaScript from raw arrays — all metric computations must use Prisma aggregate queries (GROUP BY, SUM, COUNT). Never fetch raw task arrays and filter in JS in the analytics service.
- **Pitfall (Critical):** SprintMetric snapshot outside the transaction — if `snapshotSprintMetrics` is called after the transaction commits, a server crash between COMPLETED and snapshot leaves a sprint with no metrics. The snapshot call must be inside `prisma.$transaction`.
- **Pitfall 6 (Moderate):** Quality pass rate integrity — `qualityRate` is computed from `firstReviewPassedAt IS NOT NULL`, not from the current AC `passed` state. AC items can be modified after snapshot; the timestamp is immutable.
- **Pitfall 13 (Minor):** Fix `TimePage.jsx` in this phase as a forcing function — it demonstrates the anti-pattern the analytics service must avoid. Fixing it establishes the correct server-side aggregation pattern.

**Plans**: 5 plans

Plans:
- [x] 05-01-PLAN.md -- Wave 0 test stubs: analytics.test.js with 6 RED-state cases (ANLT-01..05)
- [x] 05-02-PLAN.md -- SprintMetric schema migration + db push [BLOCKING] (ANLT-05)
- [x] 05-03-PLAN.md -- analytics.service.js (snapshotSprintMetrics + getSprintAnalytics + getCumulativeAnalytics) + completeSprint wiring + TimePage server fix (ANLT-01..03, ANLT-05)
- [x] 05-04-PLAN.md -- analytics.routes.js + analytics.controller.js + register in app.js (ANLT-01..04)
- [x] 05-05-PLAN.md -- Client layer: analytics.api.js + useAnalyticsStore.js + AnalyticsPage.jsx + Sidebar + App.jsx + timeLogs.api.js client fix + npm install recharts + date-fns (ANLT-01..05)

**UI hint**: yes

---

## Progress Table

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 7/7 | Complete | 2026-04-18 |
| 2. Sprint Core | 8/8 | Complete | 2026-04-18 |
| 3. Quality Gates | 7/7 | Complete | 2026-04-19 |
| 4. Estimation & Cost | 5/5 | Complete | 2026-04-20 |
| 5. Productivity Analytics | 5/5 | Complete | 2026-04-20 |

---

## Coverage

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFR-01 | Phase 1 | Pending |
| INFR-02 | Phase 1 | Pending |
| INFR-03 | Phase 1 | Pending |
| INFR-04 | Phase 1 | Pending |
| TENT-01 | Phase 1 | Pending |
| TENT-02 | Phase 1 | Pending |
| TENT-03 | Phase 1 | Pending |
| TENT-04 | Phase 1 | Pending |
| TENT-05 | Phase 1 | Pending |
| ROLE-01 | Phase 2 | Complete |
| ROLE-02 | Phase 2 | Complete |
| ROLE-03 | Phase 2 | Complete |
| ROLE-04 | Phase 2 | Complete |
| ROLE-05 | Phase 2 | Complete |
| SPRT-01 | Phase 2 | Complete |
| SPRT-02 | Phase 2 | Complete |
| SPRT-03 | Phase 2 | Complete |
| SPRT-04 | Phase 2 | Complete |
| SPRT-05 | Phase 2 | Complete |
| BKLG-01 | Phase 2 | Complete |
| BKLG-02 | Phase 2 | Complete |
| BKLG-03 | Phase 2 | Complete |
| BKLG-04 | Phase 2 | Complete |
| QUAL-01 | Phase 3 | Pending |
| QUAL-02 | Phase 3 | Pending |
| QUAL-03 | Phase 3 | Pending |
| QUAL-04 | Phase 3 | Pending |
| QUAL-05 | Phase 3 | Pending |
| QUAL-06 | Phase 3 | Pending |
| COST-01 | Phase 4 | Complete |
| COST-02 | Phase 4 | Complete |
| COST-03 | Phase 4 | Complete |
| COST-04 | Phase 4 | Complete |
| COST-05 | Phase 4 | Complete |
| COST-06 | Phase 4 | Complete |
| ANLT-01 | Phase 5 | Complete |
| ANLT-02 | Phase 5 | Complete |
| ANLT-03 | Phase 5 | Complete |
| ANLT-04 | Phase 5 | Complete |
| ANLT-05 | Phase 5 | Complete |

**Coverage:** 39/39 v1 requirements mapped. No orphaned requirements.

---

*Roadmap created: 2026-04-17*
*Phase 1 planned: 2026-04-17 — 6 plans across 2 waves*
*Phase 2 planned: 2026-04-18 — 8 plans across 4 waves*
*Phase 3 planned: 2026-04-18 — 7 plans across 5 waves*
*Phase 4 planned: 2026-04-20 — 5 plans across 4 waves*
*Phase 5 planned: 2026-04-20 — 5 plans across 4 waves*
