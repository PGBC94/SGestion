---
phase: 02-sprint-core
fixed_at: 2026-04-18T20:44:46Z
review_path: .planning/phases/02-sprint-core/02-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 02: Code Review Fix Report

**Fixed at:** 2026-04-18T20:44:46Z
**Source review:** .planning/phases/02-sprint-core/02-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6
- Fixed: 6
- Skipped: 0

## Fixed Issues

### CR-01: `completeSprint` writes to non-existent `Sprint.completedAt` field

**Files modified:** `server/src/modules/sprints/sprints.service.js`
**Commit:** 440f81d
**Applied fix:** Removed `completedAt: new Date()` from the `tx.sprint.update` data object inside the `completeSprint` transaction. The Sprint model has no such column; `status: 'COMPLETED'` alone is sufficient for Phase 2. The `completedAt` field can be added to the schema in Phase 5 when analytics snapshots are implemented.

---

### CR-02: `moveToSprint` does not verify task belongs to the project

**Files modified:** `server/src/modules/backlog/backlog.service.js`
**Commit:** 4181a8d
**Applied fix:** Added a `prisma.task.findUnique` call after the sprint validation to fetch the task's `projectId`. If the task is not found or `task.projectId !== projectId`, throws a 404 error before the update is executed. This closes the cross-project task hijack vector.

---

### CR-03: Sprint Kanban board shows all project tasks, not just the active sprint's tasks

**Files modified:** `server/src/modules/tasks/tasks.service.js`, `client/src/components/kanban/KanbanBoard.jsx`
**Commit:** 7cb5f18
**Applied fix (two-part):**
- Server: added `if (filters.sprintId) where.sprintId = filters.sprintId` to the `getTasks` filter block, enabling future server-side sprint filtering.
- Client: updated `KanbanBoard` to accept a `sprintId` prop (already passed by `SprintPage`). Added a client-side filter: `const tasks = sprintId ? allTasks.filter((t) => t.sprintId === sprintId) : allTasks`. When `sprintId` is present only tasks belonging to that sprint are rendered; otherwise the full task list is used (preserving behaviour for any non-sprint Kanban usage).

---

### WR-01: `reorderBacklog` does not verify task IDs belong to the project

**Files modified:** `server/src/modules/backlog/backlog.service.js`
**Commit:** 162bfd8
**Applied fix:** Before executing the reorder transaction, fetch all task IDs with a `{ id: { in: taskIds }, projectId }` constraint. If the returned count differs from the input count, throw a 400 error. This prevents a PO of Project A from mutating `order` values on tasks from Project B.

---

### WR-02: `startSprint` TOCTOU window — pre-check intent not documented

**Files modified:** `server/src/modules/sprints/sprints.service.js`
**Commit:** 59f0691
**Applied fix:** Replaced the existing terse comment above the `findFirst` call with a three-line comment that explicitly states: (1) the `findFirst` is best-effort only, (2) the partial unique index (SPRT-02) is the atomic backstop, and (3) the P2002 catch below must not be removed. No logic changes — documentation only.

---

### WR-03: `updateScrumRole` returns 500 when target member not found (unhandled P2025)

**Files modified:** `server/src/modules/projects/projects.service.js`
**Commit:** f383cc9
**Applied fix:** Added a `getProjectMember(projectId, memberId)` pre-fetch after the caller authorization checks. If the result is falsy, throws an explicit 404 error (`Miembro no encontrado en este proyecto.`) before the `prisma.projectMember.update` is reached. This matches the pattern already used in `removeMember` in the same file.

---

_Fixed: 2026-04-18T20:44:46Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
