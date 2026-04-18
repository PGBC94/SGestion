# Domain Pitfalls

**Domain:** Scrum-focused project management SaaS (multi-tenant, with quality gates and productivity analytics)
**Researched:** 2026-04-17
**Project:** SGestion — Node.js/Express/Prisma/PostgreSQL + React 19/Zustand

---

## Critical Pitfalls

Mistakes that cause rewrites, data leaks, or unusable analytics.

---

### Pitfall 1: Permissions Helper Explosion on New Scrum Modules

**What goes wrong:** The `getMember`/`requireMember`/`requireOwnerOrAdmin` helpers are already copy-pasted verbatim into all six existing service files (`projects.service.js`, `tasks.service.js`, `bugs.service.js`, `checklists.service.js`, `labels.service.js`, `time-logs.service.js`). Adding Sprint, AcceptanceCriteria, DefinitionOfDone, and Analytics service modules without consolidating first means the authorization logic will exist in 10+ independent files. When Scrum roles (Scrum Master / Product Owner / Developer) are added, updating the role-check logic requires touching every file independently — one missed file creates a silent privilege escalation.

**Why it happens:** The pattern feels fast to copy for each new module but authorization invariants (e.g., "only Scrum Masters can start/complete sprints") become impossible to audit when scattered.

**Consequences:** A VIEWER or plain MEMBER calling `POST /api/sprints/:id/complete` passes `requireMember` (which already has zero role discrimination per the CONCERNS.md finding) and completes a sprint they have no business touching. The VIEWER role has been defined in the schema since day one and still does no enforcement — this will repeat with Scrum roles unless the root cause is fixed.

**Warning signs:**
- Any new service file opens with a local copy of `getMember`
- PR diffs show the same helper function body in multiple files
- Role-related bug reports appear only in some features but not others

**Prevention:**
1. Before writing the first Sprint service, extract all four helpers to `server/src/lib/permissions.js` and replace all six existing copies with imports. This is a mechanical refactor with no logic change — do it as Phase 1's first task.
2. Implement a role-hierarchy check function in `permissions.js`: `requireScrumMasterOrAbove(member)`, `requireProductOwner(member)`, `requireNotViewer(member)`. These become the single source of truth for all current and future modules.
3. Add a lint rule or ESLint custom rule that flags any function literally named `getMember` or `requireMember` outside `lib/permissions.js`.

**Phase to address:** Phase 1 (foundation) — must be resolved before any new service module is written. This is a blocker, not a nice-to-have.

---

### Pitfall 2: Tenant Isolation Implemented at Application Layer Only

**What goes wrong:** The current architecture uses `projectId`-scoped queries for isolation (e.g., `where: { projectId }` in every `prisma.task.findMany`). When the Company/Organization entity is added as the top-level tenant boundary, the isolation boundary moves up one level — all project-scoped queries must also verify that the project belongs to the caller's company. Without a centralized enforcement point, a developer adding a new service forgets to include the company check, and User A (Company X) can access Project P (Company Y) by guessing a project ID.

**Why it happens:** Application-layer tenant filtering is easy to accidentally omit — it is not enforced by the database. A new service function that does `prisma.sprint.findMany({ where: { projectId } })` after verifying `requireMember(member)` looks correct but silently bypasses the company boundary if `getMember` only checks project membership without verifying the project's company matches the caller's company.

**Consequences:** Cross-tenant data leak. In a multi-tenant SaaS this is a critical security failure — one company can read another's sprints, tasks, and analytics. This has happened to established SaaS products and results in immediate loss of customer trust.

**Warning signs:**
- Service functions that accept `projectId` from the request URL without verifying `project.companyId === user.companyId`
- `getMember` used as the sole authorization guard for company-scoped resources
- No integration test that verifies cross-company access returns 403

**Prevention:**
1. When adding the Company model, add a `requireSameCompany(project, user)` guard to `permissions.js` that verifies `project.companyId === user.companyId`. Every service function that accepts a `projectId` must call this after loading the project.
2. Consider a Prisma middleware that automatically appends `companyId` to all queries on models that have a `companyId` field — this provides defense-in-depth at the ORM layer without relying on every developer remembering.
3. Write a single cross-tenant integration test early: create two companies, two users, verify that Company B's user gets 403 on all Company A's resources. Run this in CI permanently.
4. The existing `getMember` check is not sufficient for multi-tenancy — membership in a project does not prove the project belongs to your company if an admin manually cross-links entities.

**Phase to address:** Phase 2 (multi-tenancy schema) — must be baked in when Company model is first introduced, not retrofitted after Sprint/Analytics modules are built.

---

### Pitfall 3: Quality Gate Enforced Only in One Code Path (Status Update Bypass)

**What goes wrong:** The DoD/AC gate ("task cannot be marked DONE unless all DoD items are checked and all AC are confirmed") is easy to implement in `updateStatus` but the current codebase also has a general `updateTask` function that accepts arbitrary field updates including `status`. If the gate is only added to `updateStatus`, a caller that sends `PATCH /api/tasks/:id` with `{ status: 'DONE' }` in the body bypasses the DoD/AC check entirely.

**Concrete evidence from codebase:** `tasks.service.js` exposes both `updateStatus` (line 141) and `updateTask` (line 111). Both can set the task status. Currently `tasks.controller.js` routes `PATCH /tasks/:id/status` to `updateStatus` and `PATCH /tasks/:id` to `updateTask`. One guard in `updateStatus` is not sufficient.

**Why it happens:** The quality gate is thought of as a "status-change guard" but developers think of `updateTask` as "general update endpoint" and don't apply the same guard, or do apply it inconsistently.

**Consequences:** Velocity and quality pass rate analytics become meaningless — tasks bypass the gate, get counted as DONE without valid AC, and the quality pass rate metric (which is the product's core differentiator) reports inflated numbers.

**Warning signs:**
- DoD/AC check exists only in `updateStatus` service function, not in `updateTask`
- Tests only cover the `/status` endpoint and miss the general update path
- QA team members report tasks appearing as DONE without their AC review

**Prevention:**
1. Extract the DoD/AC gate into a standalone function `assertDodAcClear(taskId, tx)` in the task service (or permissions lib). Both `updateStatus` and `updateTask` call this when the incoming data includes `status: 'DONE'`.
2. Make the gate a Prisma middleware or a pre-mutation hook that triggers on any `task.update` where `status` is being set to `DONE` — this is defense-in-depth at the ORM layer.
3. The validation also needs to run in the reorder endpoint (`reorderTasks` at line 154 of `tasks.service.js`) — drag-and-drop to the DONE column is another bypass vector.
4. Write an explicit test: "task with incomplete DoD returns 422 when status is set to DONE via any endpoint."

**Phase to address:** Phase 3 (quality gates) — design the gate as a shared utility from day one, not per-endpoint.

---

### Pitfall 4: Analytics Computed on Read (Unbounded Query Cost)

**What goes wrong:** Velocity, commitment rate, and quality pass rate are aggregate metrics computed across all tasks in a sprint, per developer. Computing these on every dashboard request by doing `prisma.task.findMany({ where: { sprintId, assigneeId } })` and aggregating in JavaScript grows proportionally with sprint history. The existing `TimePage.jsx` already demonstrates this anti-pattern: all time logs are fetched and filtered in the client. The same mistake in analytics yields O(sprints × developers × tasks) data loaded on every page view.

**Why it happens:** It is faster to write `tasks.filter(t => t.assigneeId === dev.id && t.status === 'DONE')` in JavaScript than to design a proper aggregation strategy. The mistake is invisible during development (small data) and only manifests in production.

**Consequences:** Analytics dashboard becomes unusable as sprint count grows. Railway's free tier has strict memory limits — a project with 20 developers × 10 sprints × 50 tasks loads 10,000 records per dashboard render.

**Warning signs:**
- Analytics service functions that call `prisma.task.findMany` and process results in JavaScript
- Response times on the analytics endpoint that increase linearly with task count
- No database indexes on `sprintId`, `assigneeId`, or `status` (the schema currently has no `@@index` directives at all)

**Prevention:**
1. Use PostgreSQL aggregate queries for analytics from day one. Velocity = `SUM(storyPoints) WHERE status = 'DONE' AND sprintId = ?` — one SQL query, not N JavaScript filters.
2. Add `@@index([sprintId, assigneeId, status])` on the Task model in the first sprint-related migration. The schema currently has zero indexes beyond FK constraints.
3. Consider a `SprintSnapshot` model: when a sprint is completed, write a row with pre-computed metrics (velocity, commitment rate, quality pass rate) per developer. This makes the historical analytics dashboard an index scan on a small table rather than a full task scan.
4. Never load raw task lists into JavaScript for aggregation — always push the GROUP BY and SUM into the database layer.

**Phase to address:** Phase 4 (analytics) — but the data model decisions (sprintId index, snapshot table) belong in Phase 2/3 migrations.

---

### Pitfall 5: Sprint State Machine Not Enforced (Concurrent Active Sprints)

**What goes wrong:** Scrum requires at most one ACTIVE sprint per project at a time. Without a database-level or service-level constraint, a race condition or a UI bug allows two sprints to be set to ACTIVE simultaneously. Analytics that compute velocity "for the active sprint" then return ambiguous or doubled results.

**Why it happens:** The sprint status is a simple enum field. Service code that transitions a sprint from PLANNING to ACTIVE checks "is there already an active sprint?" but this check-then-update pattern is not atomic — two concurrent requests can both pass the check before either commits the update.

**Consequences:** Two active sprints means tasks can be in either, velocity is split or double-counted, and Sprint board renders two competing columns. Resetting this state requires manual DB intervention.

**Warning signs:**
- `activateSprint` service function uses a non-transactional read-then-write pattern
- No unique partial index on `(projectId, status = 'ACTIVE')` in the database
- Load tests with concurrent sprint activation never run (zero tests currently)

**Prevention:**
1. Add a PostgreSQL partial unique index: `CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE'`. This makes the constraint atomic at the DB level — no application code can violate it.
2. The service function should still perform the check and throw a readable error (not rely solely on the DB constraint for UX), but the DB constraint is the authoritative enforcement.
3. Similarly enforce that a COMPLETED sprint cannot be reactivated — add explicit state transition validation: PLANNING → ACTIVE → COMPLETED is the only valid path.

**Phase to address:** Phase 3 (sprint CRUD) — the partial index must be in the sprint migration, not added retroactively.

---

## Moderate Pitfalls

---

### Pitfall 6: Productivity Metric Gaming via Self-Assignment and Story Point Inflation

**What goes wrong:** When individual productivity analytics are visible (velocity, quality pass rate), team members optimize for the metrics rather than the work. The highest-risk patterns for this codebase are: (a) developers assigning themselves tasks with inflated story points after the work is done, (b) developers marking AC as "confirmed" on their own tasks, and (c) tasks added to a sprint after it starts being excluded from commitment-rate calculations but still counting toward velocity.

**Why it happens:** The current `updateTask` and `updateStatus` allow any project member to modify any task. When analytics are per-assignee, self-service reassignment and self-approval create an honor-system problem.

**Consequences:** The "combined productivity view" (velocity + commitment + quality) that is the product's core differentiator becomes untrustworthy, which kills product-market fit.

**Warning signs:**
- Story point field is editable after a sprint is ACTIVE
- AC confirmation is done by the same user who is the task assignee
- Tasks added to a sprint mid-sprint count identically to planned tasks in commitment rate

**Prevention:**
1. Lock story points once a sprint moves to ACTIVE. The service layer should reject `storyPoints` updates on tasks in an active sprint.
2. Require AC confirmation from a user with Product Owner role (not the assignee). This is a domain rule from Scrum, not just a UI preference.
3. Tag each task with a `sprintCommittedAt` timestamp when it is added to the sprint. Commitment rate = (tasks completed with `sprintCommittedAt` before sprint start) / (total tasks with `sprintCommittedAt` before sprint start). Mid-sprint additions are tracked separately as scope change.
4. Make story-point edits by Scrum Master / PO only — not by the Developer role — once a sprint is active.

**Phase to address:** Phase 3 (sprint planning) and Phase 4 (analytics design) — the `sprintCommittedAt` field belongs in the sprint migration.

---

### Pitfall 7: Role Schema Migration Breaks Existing Auth Flows

**What goes wrong:** The existing codebase has two role systems: global `Role` enum (ADMIN/MANAGER/DEVELOPER/QA on `User`) and per-project `ProjectRole` enum (OWNER/ADMIN/MEMBER/VIEWER on `ProjectMember`). Adding Scrum roles (Scrum Master/Product Owner/Developer) requires extending or replacing `ProjectRole`. A naive `ALTER TYPE ProjectRole ADD VALUE 'SCRUM_MASTER'` in PostgreSQL is irreversible — enum values cannot be removed once added. If the migration is wrong, rolling back requires a full enum rebuild with data migration.

**Concrete evidence from codebase:** `requireOwnerOrAdmin` in all six service files hardcodes `member.role !== 'OWNER' && member.role !== 'ADMIN'`. Every Scrum Master permission check that should supersede OWNER/ADMIN will need to update all six of these comparisons — unless the helper consolidation in Pitfall 1 is done first.

**Warning signs:**
- Migration files use `ALTER TYPE ... ADD VALUE` without a corresponding removal strategy
- Six service files each hardcode role string comparisons
- No test verifies that existing OWNER users retain access after the migration

**Prevention:**
1. Do not use PostgreSQL enum extension for Scrum roles — use a string field with application-layer validation instead, or create a separate `ScrumRole` enum/table. This preserves reversibility.
2. Alternative: Keep `ProjectRole` (OWNER/ADMIN/MEMBER/VIEWER) as the access tier and add a separate nullable `scrumRole` field (SCRUM_MASTER/PRODUCT_OWNER/DEVELOPER) on `ProjectMember`. The two systems coexist: `ProjectRole` controls data access, `scrumRole` controls Scrum ceremony permissions.
3. Write a migration smoke test: after migration, verify existing members still have their original roles and can still perform their original actions.

**Phase to address:** Phase 2 (multi-tenancy + role model) — must be resolved before any permission check references Scrum roles.

---

### Pitfall 8: Refresh Token Rotation Absent Creates Persistent Session Hijack Risk

**What goes wrong:** `auth.service.js:87` (`refresh` function) reads the stored refresh token, verifies it, issues a new access token, but does not delete the old refresh token. A stolen refresh token remains valid for its full 7-day window — logout only invalidates if the user actively logs out using that same token. Additionally, `refreshTokenExpiresAt()` hardcodes 7 days (line 18) regardless of `JWT_REFRESH_EXPIRES_IN`, so the DB-stored expiry and the JWT claim can diverge, making time-based revocation unreliable.

**Consequences:** An attacker with a captured refresh token has persistent access until the hardcoded 7 days expire, regardless of the user's actions. This is a known OWASP session management vulnerability.

**Warning signs:**
- `refresh` service function does not call `prisma.refreshToken.delete` before or after issuing a new token
- `refreshTokenExpiresAt()` contains a hardcoded literal (line 18)
- No test exists for the refresh flow (zero tests in the project)

**Prevention:**
1. Implement token rotation in `refresh`: delete the consumed token and create a new one atomically in a transaction. Return the new refresh token alongside the new access token.
2. Fix `refreshTokenExpiresAt()` to parse `env.JWT_REFRESH_EXPIRES_IN` using the `ms` package (already likely available via `jsonwebtoken`'s dependency tree) or compute from the JWT's `exp` claim post-signing.
3. Implement refresh token family detection: if a previously-used (already-deleted) refresh token is presented, invalidate ALL tokens for that user — this detects token theft.

**Phase to address:** Phase 1 (foundation / security hardening) — this is a pre-existing security gap that should be closed before beta launch.

---

### Pitfall 9: Definition of Done Template vs. Instance Confusion

**What goes wrong:** DoD is defined at the project level (a template checklist) but must be instantiated per task at the moment the task is moved into a sprint or reaches IN_REVIEW. A common implementation mistake is storing only the template reference on the task rather than snapshotting the DoD items. When the team updates the project DoD template (adding a new item), tasks already in-progress should NOT retroactively require the new item — the DoD is the agreement made when work started.

**Why it happens:** Developers link tasks to the DoD template via a foreign key because it's simpler. The bug is invisible until the first template update in a live sprint.

**Consequences:** Retroactive DoD changes block tasks that were valid at sprint start, creating a frustrating and confusing experience. Teams stop using DoD because it feels broken.

**Warning signs:**
- `DodItem` schema links tasks to the template via FK rather than copying item text at assignment time
- No `snapshottedAt` or `draftedAt` timestamp on task-level DoD items
- Template updates immediately affect in-progress tasks in the UI

**Prevention:**
1. Store DoD items at the task level as a snapshot: when a task enters a sprint (or when the sprint starts), copy the current DoD template items into a `TaskDodItem` table with `taskId`, `text`, `completed`. These are now owned by the task, not the template.
2. Template changes do not propagate to existing task-level DoD snapshots — only new tasks pick up the new template.
3. The same snapshot logic applies to Acceptance Criteria: AC are defined at task creation and are immutable once the sprint starts (changes require an explicit version or amendment workflow).

**Phase to address:** Phase 3 (quality gates schema design) — the data model must encode this distinction from the first migration.

---

### Pitfall 10: Socket.IO Emits Added Without Room Lifecycle Awareness

**What goes wrong:** The Socket.IO infrastructure joins users to rooms named `project:${projectId}` when they connect. Sprint events (sprint started, task moved to sprint, AC confirmed) need to emit to the right room. A developer adding sprint emits might invent new room names (`sprint:${sprintId}`) without understanding the existing `project:${projectId}` room structure — resulting in clients that are subscribed to one room receiving no events from another.

**Concrete evidence from codebase:** `server/src/lib/socket.js` and `client/src/lib/socket.js` both exist with room management wired, but no service calls `getIO().to(...).emit(...)`. The CONCERNS.md flags this as fragile: "If Socket.IO emits are added later without understanding the existing room structure, rooms may be joined at the wrong lifecycle point."

**Warning signs:**
- New emit calls use room names different from `project:${projectId}`
- Clients join/leave rooms in component mount/unmount rather than once at connection
- Sprint or AC events are emitted but clients never receive them

**Prevention:**
1. Document the room structure before adding any emits: `project:${projectId}` is the canonical room. All sprint, task, AC, DoD events emit to this room — no per-sprint rooms needed at beta scale.
2. Create a single emit wrapper in `server/src/lib/socket.js` — e.g., `emitToProject(projectId, event, data)` — that all service modules import. This prevents room name typos and makes the pattern searchable.
3. Add the first emit in the Phase 1 socket wiring task as a proving exercise (e.g., `task:updated`) before adding sprint-specific events.

**Phase to address:** Phase 2 (real-time wiring) — establish the emit pattern once and follow it for all subsequent features.

---

## Minor Pitfalls

---

### Pitfall 11: Enum Drift Between Prisma, Server Validation, and Client Constants

**What goes wrong:** Status enums (`BACKLOG`, `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) are defined in three places: the Prisma schema, Zod schemas in `tasks.controller.js`, and `client/src/constants/enums.js`. Adding `SprintStatus` (PLANNING/ACTIVE/COMPLETED) and `ScrumRole` enums will create a fourth and fifth source. When sprint status labels are renamed for UX (e.g., `PLANNING` → `DRAFT`), the controller and client must be updated independently — no compile-time check catches mismatches in a JavaScript codebase.

**Prevention:** In the first sprint migration, also introduce a shared enum validation strategy. The simplest approach for this JS codebase: a `server/src/lib/enums.js` file that exports all enum arrays as constants, imported by both controller Zod schemas and built into a client-accessible endpoint or included in the API contract. Prisma enums remain the DB source of truth; the JS constants mirror them explicitly.

**Phase to address:** Phase 2 (schema design) — establish the pattern before adding new enum types.

---

### Pitfall 12: Optimistic UI on Sprint Mutation Conflicts with Quality Gate Server Response

**What goes wrong:** The existing kanban uses optimistic drag-and-drop (client updates immediately, reverts on error). When DoD/AC quality gates block a status-to-DONE transition server-side, the optimistic update shows the task as DONE for a moment before reverting — confusing users who don't understand why the move failed without a clear error message.

**Prevention:** For quality-gate-gated status transitions, do not use optimistic updates — wait for server confirmation before updating local state. The Zustand stores should handle this case explicitly: `isMovingToDone: true` state that holds the card in transition position until the API responds. Display the DoD/AC violation message prominently on rejection.

**Phase to address:** Phase 3 (quality gates UI) — design the UX state machine for this case at sprint, not as an afterthought.

---

### Pitfall 13: `TimePage` Client-Side Filtering Pattern Will Repeat in Analytics

**What goes wrong:** `TimePage.jsx` fetches all time logs for a project and filters by date range in JavaScript. The analytics dashboard will be tempted to follow the same pattern: fetch all tasks, group by developer in JS. This is already documented in CONCERNS.md as a performance bottleneck.

**Prevention:** Treat the analytics service as a server-side aggregation concern from day one. The analytics controller returns pre-computed JSON (e.g., `{ developerId, velocity, commitmentRate, qualityPassRate }`) — never raw task arrays. Fix the `TimePage` filter as part of the analytics phase to establish the correct pattern.

**Phase to address:** Phase 4 (analytics) — and fix `TimePage` server-side filtering in the same phase as a forcing function.

---

### Pitfall 14: VIEWER Role Enforcement Deferred Again

**What goes wrong:** The VIEWER role has been in the schema since project inception and CONCERNS.md flags it explicitly: "A VIEWER currently has write access to tasks, checklist items, bugs, and time logs." With Scrum role additions, the same risk exists for a read-only "stakeholder" persona. If VIEWER enforcement is deferred again to make room for Scrum features, the product ships with a known authorization hole.

**Prevention:** Make VIEWER enforcement part of the `permissions.js` extraction task (Pitfall 1 fix). `requireNotViewer(member)` added to every write operation in the permissions lib costs one line per endpoint and resolves a known security gap. Do not add Scrum roles before fixing the existing role model.

**Phase to address:** Phase 1 (permissions consolidation) — fix simultaneously with the `getMember` extraction.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Phase 1: Permissions consolidation | Forgetting to update all 6 files → partial consolidation | Extract lib first, grep for local `getMember` definitions before declaring done |
| Phase 1: Security hardening | Refresh token rotation breaks existing client if new token not returned | Client must receive and store new refresh token in rotation response |
| Phase 2: Company/multi-tenancy schema | Cross-tenant leak via project ID guessing | `requireSameCompany` guard in every service + Prisma middleware defense-in-depth |
| Phase 2: Scrum role schema design | Irreversible PostgreSQL enum addition | Use string field + application validation or separate `scrumRole` column strategy |
| Phase 3: Sprint CRUD | Concurrent active sprint race condition | Partial unique index on `(projectId)` where `status = 'ACTIVE'` |
| Phase 3: Quality gates | DoD enforcement in only one code path | Gate in shared utility called by all endpoints that can set `status = 'DONE'` |
| Phase 3: DoD/AC data model | Retroactive template changes break in-progress tasks | Snapshot DoD items to task level at sprint start |
| Phase 4: Analytics | Client-side aggregation pattern from TimePage repeated | Server-side GROUP BY from day one; no raw task arrays returned from analytics endpoints |
| Phase 4: Metric integrity | Story point inflation and self-AC-approval | Lock points at sprint activation; require PO role for AC confirmation |
| Phase 4: Sprint snapshot | Analytics recomputed on every request | `SprintSnapshot` table written at sprint completion for historical views |
| All phases | Socket.IO room name fragmentation | Single `emitToProject()` wrapper; all events to `project:${projectId}` room |
| All phases | Enum drift across three locations | Shared `server/src/lib/enums.js` imported by controllers; same source for client constants |

---

## Sources

- Codebase analysis: `server/src/modules/tasks/tasks.service.js`, `server/src/modules/auth/auth.service.js`, `server/src/modules/projects/projects.service.js`
- Schema analysis: `server/prisma/schema.prisma`
- Tech debt audit: `.planning/codebase/CONCERNS.md`
- Project requirements: `.planning/PROJECT.md`
- Confidence: HIGH for all pitfalls grounded in concrete codebase evidence; MEDIUM for sprint state machine and DoD snapshot pitfalls (based on established Scrum implementation patterns)
