---
phase: 03-quality-gates
plan: "05"
subsystem: dod-module
tags: [dod, definition-of-done, QUAL-02, QUAL-03, sprint-snapshot, scrum-master, socket]
dependency_graph:
  requires: [03-01, 03-02, 03-03, 03-04]
  provides:
    - server/src/modules/dod/dod.routes.js (7 REST endpoints for DoD template CRUD + task completion)
    - server/src/modules/dod/dod.controller.js (Zod-validated handlers)
    - server/src/modules/dod/dod.service.js (SM-gated template management + task completion + socket events)
  affects:
    - server/src/modules/sprints/sprints.service.js (startSprint refactored to callback-form transaction with DoD snapshot)
    - server/src/app.js (dodRoutes registered under /api)
tech_stack:
  added: []
  patterns:
    - "getProjectAndValidateMember helper — requireSameCompany + getProjectMember + requireProjectMember per project-scoped operations"
    - "getTaskAndValidateMember helper — task lookup + requireSameCompany + requireProjectMember per task-scoped operations"
    - "requireScrumMaster guard on all template mutation functions (createItem, updateItem, deleteItem, reorderItems)"
    - "dodTemplate.upsert — create template if not exists, no-op update if already exists"
    - "prisma.$transaction callback form for startSprint — sprint.update AND taskDodCompletion.createMany in same atomic transaction"
    - "skipDuplicates: true on createMany — re-starting sprint is idempotent"
    - "taskId_dodItemId composite unique key for toggleCompletion update"
    - "emitToProject('dod:updated') after toggleCompletion DB write"
key_files:
  created:
    - server/src/modules/dod/dod.routes.js
    - server/src/modules/dod/dod.controller.js
    - server/src/modules/dod/dod.service.js
  modified:
    - server/src/modules/sprints/sprints.service.js
    - server/src/app.js
decisions:
  - "reorderItems calls getTemplate(projectId, userId) at end to return updated template — consistent with plan spec, avoids raw findMany after transaction"
  - "getTemplate returns { id: null, projectId, items: [] } when no template exists — avoids 404 on first access, lets SM create first item naturally"
  - "snapshot guard: createMany only runs when sprintTasks.length > 0 AND dodItems.length > 0 — skips gracefully on empty sprint or no DoD template"
  - "P2002 catch wraps the entire prisma.$transaction call — preserves race condition protection from partial unique index (SPRT-02)"
  - "emitToProject fires after transaction in startSprint (unchanged location) — socket emit is after-commit, not inside transaction"
metrics:
  duration: "~2 minutes"
  completed: "2026-04-19"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 2
---

# Phase 3 Plan 05: DoD Module + Sprint Snapshot Summary

**One-liner:** DoD template CRUD module with SCRUM_MASTER-only guards (QUAL-02) and atomic TaskDodCompletion snapshot inside startSprint transaction (QUAL-03) — template changes after sprint start cannot affect in-progress tasks.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create dod module (routes + controller + service) | 6f6f773 | server/src/modules/dod/dod.routes.js, dod.controller.js, dod.service.js |
| 2 | Refactor startSprint to use atomic transaction with DoD snapshot + register dod routes | 3796b0e | server/src/modules/sprints/sprints.service.js, server/src/app.js |

## What Was Built

### server/src/modules/dod/dod.routes.js

Seven routes on a single authenticated router:

- `GET /projects/:projectId/dod` — read template + items for any project member
- `POST /projects/:projectId/dod/items` — create DoD item (SCRUM_MASTER only)
- `PATCH /projects/:projectId/dod/reorder` — reorder items by order field (SCRUM_MASTER only)
- `PATCH /dod/items/:itemId` — update item text (SCRUM_MASTER only)
- `DELETE /dod/items/:itemId` — delete item (SCRUM_MASTER only)
- `GET /tasks/:taskId/dod` — return snapshotted TaskDodCompletion records with dodItem text
- `PATCH /tasks/:taskId/dod/:dodItemId` — toggle completion (any non-VIEWER project member)

### server/src/modules/dod/dod.controller.js

Zod-validated handlers following the checklists.controller.js pattern:

- `createDodItemSchema`: text string min(1) max(500)
- `updateDodItemSchema`: text string min(1) max(500)
- `toggleCompletionSchema`: completed boolean
- `reorderSchema`: array of `{ id: string, order: number.int.min(0) }`
- `validate()` helper: wraps safeParse, throws 422 with fieldErrors on failure
- Status codes: 201 for createItem, 204 for deleteItem, 200 for all others

### server/src/modules/dod/dod.service.js

SM-gated service with two internal validation helpers:

**getProjectAndValidateMember** — project lookup (404), requireSameCompany, getProjectMember, requireProjectMember. Used by all project-scoped operations.

**getTaskAndValidateMember** — task lookup (404), project lookup, requireSameCompany, getProjectMember, requireProjectMember. Used by getDodForTask and toggleCompletion.

**getTemplate** — any project member; returns template with items ordered by order asc; returns `{ id: null, projectId, items: [] }` when no template exists yet.

**createItem** — requireScrumMaster; upserts template (create if not exists); count existing items for auto-order; creates DodItem.

**updateItem** — loads item (404), loads template to get projectId, requireScrumMaster; updates text only.

**deleteItem** — loads item (404), loads template to get projectId, requireScrumMaster; deletes item (cascades TaskDodCompletion via schema).

**reorderItems** — requireScrumMaster; array-form $transaction updating each item's order; returns updated template via getTemplate.

**getDodForTask** — any project member; returns taskDodCompletion findMany with dodItem text and order, ordered by dodItem.order asc.

**toggleCompletion** — requireNotViewer; updates TaskDodCompletion by taskId_dodItemId composite key; emits `dod:updated` to project room.

### server/src/modules/sprints/sprints.service.js (startSprint)

Replaced bare `prisma.sprint.update` with `prisma.$transaction` callback form:

1. `tx.sprint.update` — transitions sprint to ACTIVE
2. `tx.task.findMany` — fetches all tasks in sprint
3. `tx.dodItem.findMany` — fetches all DoD items for project template
4. `tx.taskDodCompletion.createMany` — cross-joins tasks × dodItems with `completed: false`, `skipDuplicates: true`
5. Returns `activated` sprint — outer code continues to `emitToProject`

Guard: createMany only runs when `sprintTasks.length > 0 && dodItems.length > 0`.

P2002 catch preserved around the entire `prisma.$transaction(...)` call — the partial unique index (SPRT-02) remains the atomic backstop for concurrent requests.

### server/src/app.js

- Import added: `import dodRoutes from './modules/dod/dod.routes.js'`
- Phase 3 routes section extended: `app.use('/api', dodRoutes)`

## Verification Results

```
Files created:
- FOUND: server/src/modules/dod/dod.routes.js
- FOUND: server/src/modules/dod/dod.controller.js
- FOUND: server/src/modules/dod/dod.service.js

requireScrumMaster in dod.service.js: 5 matches (import + 4 call sites)
taskDodCompletion in dod.service.js: 2 matches (getDodForTask + toggleCompletion)
dod:updated in dod.service.js: 1 match
taskId_dodItemId in dod.service.js: 1 match

prisma.$transaction(async (tx) in sprints.service.js: 2 matches (startSprint + completeSprint)
taskDodCompletion.createMany in sprints.service.js: 1 match
skipDuplicates: true in sprints.service.js: 1 match

import dodRoutes in app.js: 1 match
app.use('/api', dodRoutes) in app.js: 1 match

Test suite: 42 passed | 26 todo (68 total)
Test Files: 7 passed | 3 skipped (10)
```

## Deviations from Plan

None — plan executed exactly as written. All three dod module files created with exact patterns from the interfaces block. Permission guards, helper structure, and socket events match specification precisely. startSprint transaction replacement matches the exact code block from the interfaces section.

## Known Stubs

None — all 7 exported service functions are fully implemented. The dod.test.js stubs (it.todo) remain as-is since they document behavior without testing it (consistent with the test approach in Plan 01 which deferred implementation).

## Threat Surface Scan

All STRIDE threats in the plan's threat model are mitigated:

| Threat ID | Component | Status |
|-----------|-----------|--------|
| T-3-05-01 | dod.service createItem/updateItem/deleteItem/reorderItems | mitigated — requireScrumMaster(member) on all 4 template mutations |
| T-3-05-02 | sprints.service.startSprint DoD snapshot | mitigated — prisma.$transaction callback form; P2002 catch preserved |
| T-3-05-03 | DoD template edited during active sprint | mitigated — TaskDodCompletion records are independent rows; snapshot captures IDs at activation time |
| T-3-05-04 | toggleCompletion by unauthorized member | mitigated — requireNotViewer(member) in toggleCompletion |
| T-3-05-05 | getDodForTask cross-project access | mitigated — requireSameCompany + requireProjectMember as first actions via getTaskAndValidateMember |

No new threat surface introduced beyond plan's threat model.

## Self-Check: PASSED

Files verified:
- FOUND: server/src/modules/dod/dod.routes.js
- FOUND: server/src/modules/dod/dod.controller.js
- FOUND: server/src/modules/dod/dod.service.js

Commits verified:
- FOUND: 6f6f773 (feat(03-05): create dod module with template CRUD and task completion)
- FOUND: 3796b0e (feat(03-05): atomic DoD snapshot in startSprint + register dod routes)
