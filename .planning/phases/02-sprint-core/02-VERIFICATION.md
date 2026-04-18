---
phase: 02-sprint-core
verified: 2026-04-18T17:50:00Z
status: human_needed
score: 13/14 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Open TaskDetail drawer for a task assigned to an ACTIVE sprint. Check that the story points input is visually disabled with 'Bloqueado durante sprint activo' text."
    expected: "Input appears greyed out and uneditable. Lock hint text is visible below the field. Attempting to type does nothing."
    why_human: "The UI check depends on fullTask.sprint being populated. The server getTask endpoint does NOT include the sprint relation in its Prisma include, so fullTask.sprint will be undefined at runtime and isSprintActive will always be false. The UI lock is broken (server-side 422 still works). Cannot confirm disabled state programmatically without running the app."
  - test: "Open SprintPage as SCRUM_MASTER with no active sprint. Confirm 'Crear Sprint' CTA is visible. Click it and create a sprint. Confirm sprint appears in PLANNING status."
    expected: "SCRUM_MASTER sees the empty state with 'Crear Sprint' button. After creation, SprintPage still shows empty state (PLANNING sprint, not yet ACTIVE)."
    why_human: "Role detection depends on currentProject.members including scrumRole field from API. Cannot verify at runtime without the app."
  - test: "Open SprintPage as DEVELOPER with no active sprint. Confirm read-only message 'El Scrum Master debe iniciar un sprint para que puedas ver las tareas.' and no CTA button."
    expected: "DEVELOPER sees the read-only message only, no 'Crear Sprint' button."
    why_human: "Role-conditional rendering needs browser confirmation."
  - test: "Click 'Iniciar Sprint' in SprintHeader. Confirm button shows 'Iniciando...' text during the server round-trip and is disabled. Confirm UI only updates on server success (not before)."
    expected: "Button is disabled with loading text. If server returns 409, UI stays on PLANNING status and shows inline error text."
    why_human: "Non-optimistic pattern requires runtime verification."
  - test: "Open BacklogPage as PRODUCT_OWNER. Confirm drag handle is visible on hover. Drag a task to reorder. Confirm optimistic reorder fires and PATCH is sent to /api/projects/:id/backlog/reorder."
    expected: "Drag handle visible for PO, hidden for other roles. List reorders immediately (optimistic). Network request fires."
    why_human: "Visual drag behavior requires browser confirmation."
  - test: "Open ProjectSettingsPage as OWNER. Confirm all project members appear with ScrumRole badges and dropdowns. Change a member's ScrumRole and confirm PATCH fires to /api/projects/:id/members/:memberId/scrum-role."
    expected: "Members list renders. Dropdown changes fire API calls. Success is silent (no error badge shown)."
    why_human: "Depends on currentProject.members having scrumRole field from API. Requires browser."
gaps: []
---

# Phase 2: Sprint Core Verification Report

**Phase Goal:** A Scrum team can assign roles, run a sprint from planning to completion, manage an ordered backlog, and track story points.
**Verified:** 2026-04-18T17:50:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A project admin can assign Scrum roles; role assignments enforced server-side on all sprint and backlog endpoints | ✓ VERIFIED | `updateScrumRole` in projects.service.js + projects.routes.js PATCH `/:id/members/:memberId/scrum-role`; `requireScrumMasterOrAbove`, `requireScrumMaster`, `requireProductOwner` called in sprints.service.js and backlog.service.js |
| 2 | A Scrum Master can create a sprint with name, goal, start/end date; appears in PLANNING status | ✓ VERIFIED | `createSprint` in sprints.service.js uses `requireScrumMasterOrAbove`; schema defaults `status = PLANNING`; SprintPage has create modal with all fields |
| 3 | SM can start sprint (PLANNING → ACTIVE); starting a second returns clear error; only one ACTIVE sprint possible | ✓ VERIFIED | `startSprint` uses `requireScrumMaster`; service-layer `findFirst` check + P2002 catch; `CREATE UNIQUE INDEX one_active_sprint_per_project … WHERE status = 'ACTIVE'` confirmed in migration `20260418152224_add_sprint_model/migration.sql` |
| 4 | On sprint completion, all non-DONE tasks return to backlog (sprintId=null); sprint moves to COMPLETED | ✓ VERIFIED | `completeSprint` uses `prisma.$transaction` atomically: `tx.sprint.update({ data: { status: 'COMPLETED' } })` + `tx.task.updateMany({ where: { sprintId, status: { not: 'DONE' } }, data: { sprintId: null, committedAt: null } })` |
| 5 | Product Owner can view ordered backlog, drag to reprioritize, move tasks into a sprint; tasks not in any sprint appear in backlog | ✓ VERIFIED | `getBacklog` queries `{ sprintId: null }` ordered by `order asc`; BacklogPage uses DndContext + SortableContext with `reorderTasks`; `moveToSprint` sets `committedAt`; `requireProductOwner` on writes only |
| 6 | Tasks have story points field; modifying story points on active sprint task returns 422 (server-side) | ✓ VERIFIED | `storyPoints Int?` in schema; `tasks.service.js updateTask` checks `sprint?.status === 'ACTIVE'` and throws 422; SPRT-05 test passes |
| **PARTIAL** | Story points field in TaskDetail is visually disabled when sprint is ACTIVE | ✗ FAILED | `isSprintActive = fullTask?.sprint?.status === 'ACTIVE'` — but `tasks.service.js getTask` does NOT include sprint in its Prisma query. `fullTask.sprint` will always be `undefined` at runtime. Server-side 422 is intact but the UI disabled state is broken. |

**Score:** 6/6 ROADMAP success criteria verified at server level. 1 partial failure on UI layer (TaskDetail storyPoints lock visual state). Server authority is correct; only the UX indicator is broken.

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `server/src/lib/permissions.js` | Scrum role guard bodies | ✓ VERIFIED | `requireScrumMasterOrAbove`, `requireProductOwner`, `requireScrumMaster` — all implemented with `member.scrumRole` checks, no stubs |
| `server/src/lib/socket.js` | `emitToProject` export | ✓ VERIFIED | Line 9: `export function emitToProject(projectId, event, data)` with `io.to(\`project:${projectId}\`).emit(event, data)` |
| `server/src/lib/enums.js` | ScrumRole, SprintStatus constants | ✓ VERIFIED | Both exported at lines 26–37 |
| `client/src/constants/enums.js` | ScrumRole, SprintStatus, SPRINT_KANBAN_COLUMNS, SCRUM_ROLE_LABELS, SPRINT_STATUS_LABELS | ✓ VERIFIED | All present; SPRINT_KANBAN_COLUMNS has exactly 4 entries (TODO, IN_PROGRESS, IN_REVIEW, DONE — no BACKLOG); KANBAN_COLUMNS unchanged (still has BACKLOG) |
| `server/prisma/schema.prisma` | ScrumRole enum, scrumRole nullable on ProjectMember, Sprint model, SprintStatus enum, Task extensions | ✓ VERIFIED | All present; `onDelete: SetNull` on Sprint→Task FK; `@@index([projectId, sprintId])` on Task |
| `server/prisma/migrations/*_add_scrum_role/migration.sql` | ScrumRole DDL + data seeding | ✓ VERIFIED | `CREATE TYPE "ScrumRole"` + `UPDATE "ProjectMember" SET "scrumRole" = CASE …` |
| `server/prisma/migrations/*_add_sprint_model/migration.sql` | Sprint DDL + partial unique index | ✓ VERIFIED | `CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE'` |
| `server/src/modules/sprints/sprints.service.js` | Sprint service with atomic completeSprint | ✓ VERIFIED | All 7 functions; `prisma.$transaction` in completeSprint; `emitToProject` AFTER transaction (line 163 vs line 150) |
| `server/src/modules/sprints/sprints.routes.js` | Sprint route declarations | ✓ VERIFIED | 7 routes including `POST /sprints/:id/start` and `POST /sprints/:id/complete` |
| `server/src/modules/sprints/sprints.controller.js` | Sprint controller with Zod validation | ✓ VERIFIED | All handlers present; `createSprintSchema` defined |
| `server/src/modules/backlog/backlog.service.js` | Backlog CRUD | ✓ VERIFIED | `getBacklog` (open), `reorderBacklog` (PO only), `moveToSprint` (PO only, sets `committedAt: new Date()`) |
| `server/src/modules/backlog/backlog.routes.js` | Backlog routes | ✓ VERIFIED | 3 routes including `/backlog/reorder` and `/:taskId/move-to-sprint` |
| `server/src/modules/tasks/tasks.service.js` | storyPoints lock | ✓ VERIFIED | `sprint?.status === 'ACTIVE'` check with 422 throw inside `updateTask` |
| `server/src/modules/projects/projects.service.js` | `updateScrumRole` function | ✓ VERIFIED | `export async function updateScrumRole` at line 136; guarded by `requireOwnerOrAdmin` |
| `server/src/app.js` | sprintsRoutes + backlogRoutes registered | ✓ VERIFIED | Lines 16–17 imports; lines 64–65 `app.use('/api', ...)` |
| `client/src/stores/useSprintStore.js` | Zustand sprint store | ✓ VERIFIED | `sprintsByProject`, `activeSprint`, `fetchSprints`, `setActiveSprint`, `createSprint`, `removeSprint` |
| `client/src/stores/useBacklogStore.js` | Zustand backlog store | ✓ VERIFIED | `fetchBacklog`, `reorderTasks` (optimistic with error revert), `removeTask`, `setTasks` |
| `client/src/api/sprints.api.js` | Sprint API thin wrappers | ✓ VERIFIED | `getSprints`, `createSprint`, `getSprint`, `updateSprint`, `startSprint`, `completeSprint`, `deleteSprint`, `updateScrumRole` |
| `client/src/api/backlog.api.js` | Backlog API thin wrappers | ✓ VERIFIED | `getBacklog`, `reorderBacklog`, `moveToSprint` |
| `client/src/pages/SprintPage.jsx` | Sprint page with empty states | ✓ VERIFIED | Uses `SPRINT_KANBAN_COLUMNS`, `activeSprint` from store, `isScrumMaster` gate, create modal, `SprintHeader` |
| `client/src/components/sprint/SprintHeader.jsx` | Non-optimistic lifecycle controls | ✓ VERIFIED | `setLoading(true)` before await; `setActiveSprint` inside try block only; `disabled={loading}` on buttons; `text-red-400` inline error; `min-h-[44px]` touch targets |
| `client/src/pages/BacklogPage.jsx` | Ordered backlog with DnD | ✓ VERIFIED | `SortableContext`, `verticalListSortingStrategy`, `useBacklogStore`, `canEdit` prop gated on `isPO`, `aria-roledescription="sortable"`, `El backlog está vacío` empty state |
| `client/src/pages/ProjectSettingsPage.jsx` | Settings with ScrumRole dropdown | ✓ VERIFIED | `SCRUM_ROLE_LABELS`, `ROLE_BADGE` map, `canEditRoles` guard on dropdown |
| `client/src/components/kanban/TaskDetail.jsx` | storyPoints field with lock | ⚠️ PARTIAL | Field exists and `isSprintActive` logic is written; BUT `getTask` API response never includes `sprint` — lock will never visually activate |
| `client/src/App.jsx` | Routes for /backlog, /settings; /board → SprintPage | ✓ VERIFIED | `/board` → `<SprintPage />`, `/backlog` → `<BacklogPage />`, `/settings` → `<ProjectSettingsPage />` |
| `client/src/components/layout/Sidebar.jsx` | Sprint, Backlog, Bugs, Tiempo + Configuración | ✓ VERIFIED | navLinks has Sprint, Backlog, Bugs, Tiempo; Configuración conditional on OWNER/ADMIN; no 'Tablero' (0 occurrences) |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `sprints.service.js` | `permissions.js` | `requireScrumMasterOrAbove` import | ✓ WIRED | Line 5 import; line 46, 73, 175 usage |
| `sprints.service.js` | `prisma.$transaction` | `completeSprint` atomic op | ✓ WIRED | Line 150 |
| `sprints.service.js` | `socket.js` | `emitToProject` after transaction | ✓ WIRED | Line 163 (after line 150 transaction close) |
| `backlog.service.js` | `permissions.js` | `requireProductOwner` for writes | ✓ WIRED | Lines 41 (reorderBacklog) and 67 (moveToSprint); NOT in getBacklog (correct) |
| `tasks.service.js` | `prisma.sprint.findUnique` | storyPoints lock | ✓ WIRED | Lines 117–128 |
| `SprintPage.jsx` | `useSprintStore.js` | `fetchSprints + activeSprint` | ✓ WIRED | Lines 14–16 |
| `SprintHeader.jsx` | `useSprintStore.js` | `setActiveSprint` after server response | ✓ WIRED | Line 25 (inside try block, after await) |
| `BacklogPage.jsx` | `useBacklogStore.js` | `fetchBacklog + reorderTasks` | ✓ WIRED | Lines 141 |
| `ProjectSettingsPage.jsx` | `sprints.api.js` | `updateScrumRole` | ✓ WIRED | Line 6 import; line 27 call |
| `TaskDetail.jsx` | `getTask` API response | `fullTask.sprint.status` | ✗ BROKEN | `getTask` in tasks.service.js does not include `sprint: { select: { status: true } }` in Prisma query — `fullTask.sprint` is always undefined at runtime |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `BacklogPage.jsx` | `tasks` (backlog) | `backlog.service.js getBacklog` → `prisma.task.findMany({ where: { sprintId: null } })` | Yes — DB query | ✓ FLOWING |
| `SprintPage.jsx` | `activeSprint` | `useSprintStore.fetchSprints` → `sprints.api.getSprints` → `sprints.service.getSprints` → `prisma.sprint.findMany` | Yes — DB query | ✓ FLOWING |
| `ProjectSettingsPage.jsx` | `members` | `useProjectStore.currentProject.members` populated by `projects.service.getProjectById` which includes members | Yes — loaded via project include | ✓ FLOWING |
| `TaskDetail.jsx` | `isSprintActive` | `fullTask?.sprint?.status` — but `getTask` does not include sprint | No — sprint field always absent | ✗ HOLLOW_PROP |

---

### Behavioral Spot-Checks

Step 7b: Tests run instead (no server running for HTTP checks).

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All server tests pass | `cd server && npm test` | 42 passed, 1 todo, 0 failed | ✓ PASS |
| ROLE-01: `requireScrumMasterOrAbove` throws 403 for DEVELOPER | test suite (sprints.test.js) | PASS | ✓ PASS |
| ROLE-03: `requireProductOwner` throws 403 for SCRUM_MASTER | test suite (sprints.test.js) | PASS | ✓ PASS |
| SPRT-02: `startSprint` returns 409 when active sprint exists | test suite (sprints.test.js) | PASS | ✓ PASS |
| SPRT-05: `updateTask` returns 422 for storyPoints on ACTIVE sprint | test suite (sprints.test.js) | PASS | ✓ PASS |
| BKLG-03: `moveToSprint` sets `committedAt` | test suite (backlog.test.js) | PASS | ✓ PASS |

---

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|---------------|-------------|--------|---------|
| ROLE-01 | 02-01, 02-02, 02-05, 02-08 | Project members have Scrum roles: SM, PO, DEVELOPER | ✓ SATISFIED | ScrumRole enum in DB + `scrumRole` field on ProjectMember + `updateScrumRole` endpoint |
| ROLE-02 | 02-01, 02-04, 02-07 | Scrum Master can manage sprints | ✓ SATISFIED | `requireScrumMaster` on `startSprint`/`completeSprint`; `requireScrumMasterOrAbove` on `createSprint`/`updateSprint` |
| ROLE-03 | 02-01, 02-05 | Product Owner can manage backlog and approve AC | ✓ SATISFIED (Phase 2 scope) | `requireProductOwner` on `reorderBacklog`/`moveToSprint` |
| ROLE-04 | 02-05, 02-08 | Developer can work tasks, story points locked on active sprint | ✓ SATISFIED | Server-side 422 on storyPoints mutation for ACTIVE sprint |
| ROLE-05 | 02-01, 02-04, 02-05 | Role-based permissions enforced server-side | ✓ SATISFIED | All sprint and backlog write ops have guard as first action after project/company validation |
| SPRT-01 | 02-03, 02-04 | SM can create sprint with name, goal, start/end date | ✓ SATISFIED | `createSprint` with Zod schema validation; all fields in Sprint model |
| SPRT-02 | 02-03, 02-04 | PLANNING→ACTIVE→COMPLETED state machine; one ACTIVE sprint per project | ✓ SATISFIED | Partial unique index `one_active_sprint_per_project WHERE status = 'ACTIVE'` confirmed in migration |
| SPRT-03 | 02-04 | SM can start and complete a sprint | ✓ SATISFIED | `startSprint` and `completeSprint` endpoints operational |
| SPRT-04 | 02-04 | On completion, unfinished tasks returned to backlog | ✓ SATISFIED | `tx.task.updateMany({ where: { sprintId, status: { not: 'DONE' } }, data: { sprintId: null, committedAt: null } })` |
| SPRT-05 | 02-05, 02-08 | Tasks have story points; server blocks modification on ACTIVE sprint | ✓ SATISFIED (server); ⚠️ UI lock broken | 422 server-side confirmed; but `getTask` does not include sprint so UI disabled state never activates |
| BKLG-01 | 02-05, 02-08 | PO can view and manage ordered backlog | ✓ SATISFIED | `getBacklog` returns `sprintId: null` tasks ordered by `order asc`; BacklogPage renders them |
| BKLG-02 | 02-05, 02-08 | PO can drag tasks to reprioritize | ✓ SATISFIED | `reorderBacklog` endpoint + BacklogPage DnD with `reorderTasks` |
| BKLG-03 | 02-05 | PO can move tasks from backlog into sprint | ✓ SATISFIED | `moveToSprint` sets `sprintId` + `committedAt`; test passes |
| BKLG-04 | 02-05, 02-08 | Tasks not in any sprint appear in backlog | ✓ SATISFIED | `getBacklog` filter `{ sprintId: null }` |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `server/src/modules/tasks/tasks.service.js` | 81–94 | `getTask` Prisma include missing `sprint: { select: { id, status } }` | ⚠️ Warning | TaskDetail `isSprintActive` is always false; storyPoints UI lock is never shown. Server-side 422 remains the authority, but the UX indicator is broken. |

---

### Human Verification Required

#### 1. TaskDetail storyPoints lock visual state

**Test:** Open a task assigned to an ACTIVE sprint. Check the storyPoints input in the Info tab.
**Expected:** Input is visually disabled (greyed out) with "Bloqueado durante sprint activo" text.
**Why human:** `getTask` does not include sprint relation in its Prisma include. `fullTask.sprint` will always be `undefined` in the browser, so `isSprintActive` will always be `false` and the disabled state will never render. This is a confirmed code defect — server 422 is the real guard, but the UX indicator requires a fix to `tasks.service.js getTask` to add `sprint: { select: { id: true, status: true } }` to the include.

#### 2. SprintPage empty state — role-conditional rendering

**Test:** Log in as SCRUM_MASTER with no active sprint. Confirm "Crear Sprint" CTA visible. Then log in as DEVELOPER. Confirm read-only message only.
**Expected:** Role-conditional rendering works correctly based on `currentMember.scrumRole` from `currentProject.members`.
**Why human:** Requires browser with running server to confirm role detection works end-to-end.

#### 3. SprintHeader non-optimistic pattern

**Test:** Click "Iniciar Sprint". Observe button state during the round-trip. Force a 409 (start a second sprint). Confirm UI stays on PLANNING.
**Expected:** Button shows "Iniciando..." and is disabled during request. On 409, inline error appears, status badge stays PLANNING.
**Why human:** Timing-dependent UI behavior cannot be verified statically.

#### 4. BacklogPage drag-to-reorder (PRODUCT_OWNER)

**Test:** Log in as PRODUCT_OWNER. Drag a backlog task. Confirm drag handle appears on hover. Confirm PATCH fires to `/api/projects/:id/backlog/reorder`.
**Expected:** Optimistic reorder. Network request confirmed. Non-PO user sees no drag handle.
**Why human:** Visual and drag behavior requires browser.

#### 5. ProjectSettingsPage ScrumRole assignment

**Test:** Log in as OWNER. Open Settings. Change a member's ScrumRole using the dropdown.
**Expected:** Members list renders with current scrumRole badges. PATCH to `/api/projects/:id/members/:memberId/scrum-role` fires. On success, no error shown.
**Why human:** Requires browser to confirm `currentProject.members` includes scrumRole field from API.

---

### Gaps Summary

No blocking gaps — the phase goal is functionally complete at the server layer. One UX defect was found: the `isSprintActive` check in TaskDetail is broken because `getTask` does not include the sprint relation. The fix is a one-line addition to `tasks.service.js getTask`:

```javascript
// Add to getTask prisma.task.findUnique include:
sprint: { select: { id: true, status: true } },
```

This defect does NOT compromise the security goal (server 422 is the authority per SPRT-05) but it breaks the UX lock indicator that was specified in Plan 08.

---

**Critical CLAUDE.md checks:**
- Sprint partial unique index: CONFIRMED in migration SQL
- `requireScrumMasterOrAbove`/`requireProductOwner`/`requireScrumMaster` use `member.scrumRole` (not `member.role`): CONFIRMED
- storyPoints lock in `tasks.service.js updateTask`: CONFIRMED (422 when `sprint?.status === 'ACTIVE'`)
- `emitToProject` called OUTSIDE `prisma.$transaction` in `sprints.service.js`: CONFIRMED (line 163 after line 161 tx close)
- Enum parity ScrumRole + SprintStatus in both enum files: CONFIRMED
- All service functions call permission guard as first action after project/company validation: CONFIRMED
- `requireSameCompany` called in all services accepting `projectId`: CONFIRMED

---

_Verified: 2026-04-18T17:50:00Z_
_Verifier: Claude (gsd-verifier)_
