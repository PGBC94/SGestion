---
phase: 02-sprint-core
reviewed: 2026-04-18T00:00:00Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - server/src/lib/permissions.js
  - server/src/lib/socket.js
  - server/src/lib/enums.js
  - client/src/constants/enums.js
  - server/prisma/schema.prisma
  - server/src/modules/sprints/sprints.routes.js
  - server/src/modules/sprints/sprints.controller.js
  - server/src/modules/sprints/sprints.service.js
  - server/src/app.js
  - server/src/modules/backlog/backlog.routes.js
  - server/src/modules/backlog/backlog.controller.js
  - server/src/modules/backlog/backlog.service.js
  - server/src/modules/tasks/tasks.service.js
  - server/src/modules/projects/projects.routes.js
  - server/src/modules/projects/projects.controller.js
  - server/src/modules/projects/projects.service.js
  - client/src/api/sprints.api.js
  - client/src/api/backlog.api.js
  - client/src/stores/useSprintStore.js
  - client/src/stores/useBacklogStore.js
  - client/src/pages/SprintPage.jsx
  - client/src/components/sprint/SprintHeader.jsx
  - client/src/components/kanban/KanbanBoard.jsx
  - client/src/pages/BacklogPage.jsx
  - client/src/pages/ProjectSettingsPage.jsx
  - client/src/components/kanban/TaskDetail.jsx
  - client/src/App.jsx
  - client/src/components/layout/Sidebar.jsx
  - server/tests/sprints.test.js
  - server/tests/backlog.test.js
findings:
  critical: 3
  warning: 3
  info: 2
  total: 8
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-04-18
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Phase 2 Sprint Core delivers sprint lifecycle management, backlog management, Scrum role enforcement, and the sprint Kanban board. The overall structure is sound: the SPRT-02 partial unique index is present in the migration, socket emits are correctly placed outside transactions, and the `getMember`/`requireMember` consolidation check passes cleanly. However, three critical defects were found that will cause runtime failures or authorization bypasses in production.

The most severe issue is a schema/code mismatch in `completeSprint`: the service writes a `completedAt` field to the Sprint record, but that field does not exist on the `Sprint` model — it exists only on `Task`. This will throw a Prisma error on every sprint completion attempt. The second critical issue is a cross-tenant task hijack: `backlog.service.moveToSprint` never verifies the target task belongs to the given project, allowing a Product Owner of Project A to assign tasks from Project B into their sprint. The third critical issue is a logic defect in `SprintPage`: the Kanban board displays all project tasks regardless of sprint assignment, so tasks in planning or completed sprints appear alongside active-sprint tasks.

---

## Critical Issues

### CR-01: `completeSprint` writes to non-existent `Sprint.completedAt` field — runtime crash on every completion

**File:** `server/src/modules/sprints/sprints.service.js:151`

**Issue:** `completeSprint` calls `tx.sprint.update({ data: { status: 'COMPLETED', completedAt: new Date() } })`. The `Sprint` model in `schema.prisma` has no `completedAt` column — that field lives on `Task`. Prisma's strict field validation will throw `PrismaClientValidationError` at runtime, meaning no sprint can ever be completed. The migration file `20260418152224_add_sprint_model/migration.sql` confirms only `startDate`, `endDate`, `status`, `name`, `goal`, `createdAt`, and `updatedAt` were created for the Sprint table.

**Fix:** Either remove `completedAt` from the sprint update (status change alone is sufficient for Phase 2), or add the field to the schema and generate a migration:

Option A — remove the field (correct for Phase 2):
```js
const completed = await tx.sprint.update({
  where: { id: sprintId },
  data: { status: 'COMPLETED' },
})
```

Option B — add the field to the schema (needed for Phase 5 analytics anyway):
```prisma
// schema.prisma, inside Sprint model
completedAt DateTime?
```
Then run `npx prisma migrate dev --name add_sprint_completed_at`.

---

### CR-02: `moveToSprint` does not verify that the task belongs to the project — cross-project task hijack

**File:** `server/src/modules/backlog/backlog.service.js:70-76`

**Issue:** After verifying project membership and sprint ownership, `moveToSprint` calls `prisma.task.update({ where: { id: taskId }, data: { sprintId, committedAt: new Date() } })` with no check that `task.projectId === projectId`. A Product Owner authenticated to Project A can supply the `taskId` of a task from Project B via the URL parameter. Because the task lookup is done directly by `taskId` without a `projectId` constraint, the update succeeds, moving another project's task into Project A's sprint. This is an authorization bypass.

**Fix:** Add a project ownership check before the update:
```js
const task = await prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } })
if (!task || task.projectId !== projectId) {
  const err = new Error('Tarea no encontrada en este proyecto.')
  err.status = 404
  throw err
}

return prisma.task.update({
  where: { id: taskId },
  data: { sprintId, committedAt: new Date() },
  include: { assignee: { select: { id: true, name: true, avatar: true } } },
})
```

---

### CR-03: Sprint Kanban board shows all project tasks, not just the active sprint's tasks

**File:** `client/src/pages/SprintPage.jsx:173` / `client/src/components/kanban/KanbanBoard.jsx:31-34`

**Issue:** `SprintPage` passes `sprintId={activeSprint.id}` to `KanbanBoard`, but `KanbanBoard` never uses `sprintId`. It calls `fetchTasks(projectId)` which hits `GET /projects/:projectId/tasks` with no sprint filter. The `getTasks` service also accepts no `sprintId` filter. The result is that the Kanban board renders every task in the project — including backlog tasks with no sprint, tasks in planning sprints, and tasks from completed sprints — alongside the active sprint's tasks. This corrupts the sprint view and breaks the Scrum workflow.

**Fix (two-part):**

Server — add `sprintId` as an accepted filter in `tasks.service.js`:
```js
// tasks.service.js, inside getTasks, after the existing filter block
if (filters.sprintId) where.sprintId = filters.sprintId
```

Client — pass `sprintId` to `fetchTasks` via the filters mechanism in `KanbanBoard`:
```js
// KanbanBoard.jsx — add sprintId to props and use it
export default function KanbanBoard({ projectId, columns, sprintId }) {
  useEffect(() => {
    if (sprintId) {
      fetchTasks(projectId, { sprintId })
    } else {
      fetchTasks(projectId)
    }
    fetchLabels(projectId)
  }, [projectId, sprintId, ...])
```

Alternatively, filter client-side in `KanbanBoard` after fetch:
```js
const tasks = (tasksByProject[projectId] ?? []).filter(
  (t) => !sprintId || t.sprintId === sprintId
)
```

---

## Warnings

### WR-01: `reorderBacklog` does not verify that the task IDs belong to the project — cross-project order mutation

**File:** `server/src/modules/backlog/backlog.service.js:43-44`

**Issue:** `reorderBacklog` runs `updates.map((u) => prisma.task.update({ where: { id: u.id }, data: { order: u.order } }))` with no check that each `u.id` belongs to `projectId`. A Product Owner authenticated to Project A can supply task IDs from Project B to reorder them. This is a weaker form of the same authorization gap as CR-02, since it can only change `order` values rather than moving tasks between sprints.

**Fix:** Verify that all task IDs belong to the project before executing the transaction:
```js
const taskIds = updates.map((u) => u.id)
const owned = await prisma.task.findMany({
  where: { id: { in: taskIds }, projectId },
  select: { id: true },
})
if (owned.length !== taskIds.length) {
  const err = new Error('Una o más tareas no pertenecen a este proyecto.')
  err.status = 400
  throw err
}
```

---

### WR-02: `startSprint` TOCTOU window — service-layer check is not atomic with the partial index catch

**File:** `server/src/modules/sprints/sprints.service.js:104-126`

**Issue:** `startSprint` runs a `findFirst` for `ACTIVE` status and then, if none found, proceeds with a bare `sprint.update`. There is a race window between the `findFirst` check (line 104) and the `update` (line 115): two concurrent requests for different sprints in the same project can both pass the `findFirst` check. The partial unique index (SPRT-02) will then catch the second update and emit a `P2002` error, which is correctly caught and converted to a 409 at line 120-124. The logic is ultimately safe due to the index, but the `findFirst` check is not inside a transaction, so the P2002 path is reachable under concurrent load. The real risk is that the error message exposed in the P2002 catch path is correct, but the guard should be documented as a best-effort check only (the index is the real guard). This is more of a documentation/clarity concern that could mislead future maintainers into believing the service-layer check is sufficient and removing the index.

**Fix:** Add a comment that makes the intent explicit and avoids future confusion:
```js
// Best-effort pre-check; the partial unique index (SPRT-02) is the atomic backstop.
// If two concurrent requests race past this check, the DB will reject the second with P2002.
const existingActive = await prisma.sprint.findFirst({
  where: { projectId: sprint.projectId, status: 'ACTIVE' },
})
```
The actual `try/catch` block for P2002 already exists (line 119-125) — this is good. No logic change needed, only the comment above.

---

### WR-03: `updateScrumRole` in `projects.service.js` silently accepts `memberId` that does not belong to the project

**File:** `server/src/modules/projects/projects.service.js:143-149`

**Issue:** `updateScrumRole` uses `prisma.projectMember.update({ where: { projectId_userId: { projectId, userId: memberId } } })`. Prisma will throw a `P2025` ("record to update not found") error if the `memberId` is not a member of the project, but this error is unhandled in the service. It will propagate as an unhandled 500 rather than a meaningful 404 response.

**Fix:** Add a not-found check before the update, or catch P2025:
```js
export async function updateScrumRole(projectId, callerId, memberId, scrumRole) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, callerId)
  const caller = await getProjectMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  // Verify the target member exists in this project
  const target = await getProjectMember(projectId, memberId)
  if (!target) {
    const err = new Error('Miembro no encontrado en este proyecto.')
    err.status = 404
    throw err
  }

  return prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId: memberId } },
    data: { scrumRole },
    include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
  })
}
```

---

## Info

### IN-01: `server/src/lib/enums.js` is missing `CompanyRole` values that exist in `client/src/constants/enums.js`

**File:** `server/src/lib/enums.js` (compare with `client/src/constants/enums.js`)

**Issue:** The client enum file exports `TaskType`, `Priority`, `BugStatus`, `ProjectStatus`, `KANBAN_COLUMNS`, `TASK_TYPE_LABELS`, `TASK_TYPE_COLORS`, `PRIORITY_COLORS`, `PRIORITY_LABELS`, `BUG_STATUS_LABELS`, `SCRUM_ROLE_LABELS`, `SPRINT_STATUS_LABELS`, and `SPRINT_KANBAN_COLUMNS` that have no counterpart in the server enum file. This is expected for UI-only constants. However, the `ScrumRole.VIEWER` value is present in the schema (`ScrumRole` enum in Prisma has `VIEWER`) and in both enum files, but `requireScrumMasterOrAbove` in `permissions.js` does not list `VIEWER` explicitly — it falls through to the catch-all `!==` check, which is fine logically. No code change needed. This is noted for awareness.

**Fix:** No immediate action required. Consider adding a comment to `permissions.js` noting that `VIEWER` is intentionally rejected by `requireScrumMasterOrAbove` via the else-path.

---

### IN-02: `ROLE-05` test is marked `.todo` — startSprint Scrum role rejection is not tested end-to-end

**File:** `server/tests/sprints.test.js:99`

**Issue:** The test `ROLE-05: startSprint rejects with 403 when member has DEVELOPER scrumRole` is marked `it.todo(...)`. The underlying guard (`requireScrumMaster`) is tested indirectly via the unit tests for the guard function itself, but the integration path through `startSprint → requireScrumMaster` has no coverage. If the service call were changed to use a different guard (e.g., `requireScrumMasterOrAbove` instead of `requireScrumMaster`), this test gap would miss the regression.

**Fix:** Implement the todo test:
```js
it('ROLE-05: startSprint rejects with 403 when member has DEVELOPER scrumRole', async () => {
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'PLANNING' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER' })
  await expect(startSprint('sprint-1', 'user-1')).rejects.toMatchObject({ status: 403 })
})
```

---

_Reviewed: 2026-04-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
