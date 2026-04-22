# Phase 3: Quality Gates - Pattern Map

**Mapped:** 2026-04-18
**Files analyzed:** 18 (10 new, 8 modified)
**Analogs found:** 18 / 18

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `server/src/lib/quality-gate.js` | utility | request-response | `server/src/lib/permissions.js` | role-match (lib utility, throws with `.status`) |
| `server/src/modules/acceptance/acceptance.routes.js` | route | request-response | `server/src/modules/checklists/checklists.routes.js` | exact (task-scoped, auth middleware, same pattern) |
| `server/src/modules/acceptance/acceptance.controller.js` | controller | request-response | `server/src/modules/checklists/checklists.controller.js` | exact (Zod validate helper, try/catch/next, 201/204 patterns) |
| `server/src/modules/acceptance/acceptance.service.js` | service | request-response | `server/src/modules/checklists/checklists.service.js` | exact (task-scoped, permission guards, Spanish errors) |
| `server/src/modules/dod/dod.routes.js` | route | request-response | `server/src/modules/checklists/checklists.routes.js` | exact |
| `server/src/modules/dod/dod.controller.js` | controller | request-response | `server/src/modules/checklists/checklists.controller.js` | exact |
| `server/src/modules/dod/dod.service.js` | service | CRUD | `server/src/modules/checklists/checklists.service.js` | role-match (ordered items, project-scoped, SM guard instead of notViewer) |
| `server/tests/quality-gate.test.js` | test | — | `server/tests/sprints.test.js` | exact (vitest, vi.mock prisma, describe/it blocks) |
| `server/tests/acceptance.test.js` | test | — | `server/tests/backlog.test.js` + `server/tests/sprints.test.js` | exact |
| `server/tests/dod.test.js` | test | — | `server/tests/sprints.test.js` | exact |
| `server/prisma/schema.prisma` | config | — | existing schema.prisma patterns | self-analog |
| `server/src/modules/tasks/tasks.service.js` | service | CRUD | self (inserting assertDodAcClear into 3 functions) | self-modification |
| `server/src/modules/sprints/sprints.service.js` | service | CRUD | `completeSprint()` inside same file | self-analog (transaction callback form already used in completeSprint) |
| `server/src/app.js` | config | — | lines 64-70 (Phase 2 route registration block) | exact |
| `client/src/components/task/AcceptanceCriteria.jsx` | component | request-response | `client/src/components/kanban/ChecklistSection.jsx` | exact (list + toggle + add/delete pattern) |
| `client/src/components/task/DefinitionOfDone.jsx` | component | request-response | `client/src/components/kanban/ChecklistSection.jsx` + `client/src/components/sprint/SprintHeader.jsx` | role-match |
| `client/src/api/acceptance.api.js` | utility | request-response | `client/src/api/checklists.api.js` | exact |
| `client/src/api/dod.api.js` | utility | request-response | `client/src/api/checklists.api.js` | exact |
| `client/src/components/kanban/TaskDetail.jsx` | component | request-response | self (extending TABS array, adding tab renders) | self-modification |
| `client/src/components/kanban/KanbanBoard.jsx` | component | event-driven | self (handleDragEnd modification for DONE path) | self-modification |
| `client/src/pages/ProjectSettingsPage.jsx` | component | request-response | self + `client/src/components/pages/BacklogPage.jsx` for tab state | self-modification + role-match |

---

## Pattern Assignments

### `server/src/lib/quality-gate.js` (utility, request-response)

**Analog:** `server/src/lib/permissions.js`

**Imports pattern** (lines 1, from permissions.js):
```javascript
import { prisma } from './prisma.js'
```

**Error throw pattern** (permissions.js lines 12-17, 91-94):
```javascript
// All lib utilities throw Error objects with a .status property
// Synchronous guards — no async needed for throw
export function requireProductOwner(member) {
  if (!member || member.scrumRole !== 'PRODUCT_OWNER') {
    const err = new Error('Se requiere rol de Product Owner.')
    err.status = 403
    throw err
  }
}
```

**Core pattern for quality-gate.js:**
```javascript
// quality-gate.js uses prisma directly (not a guard on a member)
// Accepts optional tx so callers inside prisma.$transaction can pass the tx client
import { prisma } from './prisma.js'

export async function assertDodAcClear(taskId, tx) {
  const db = tx ?? prisma

  const failedAc = await db.acceptanceCriteria.count({
    where: { taskId, passed: false },
  })
  if (failedAc > 0) {
    const err = new Error(`La tarea tiene ${failedAc} criterio(s) de aceptación sin aprobar.`)
    err.status = 422
    throw err
  }

  const incompleteDod = await db.taskDodCompletion.count({
    where: { taskId, completed: false },
  })
  if (incompleteDod > 0) {
    const err = new Error(`La tarea tiene ${incompleteDod} ítem(s) de DoD sin completar.`)
    err.status = 422
    throw err
  }
}
```

---

### `server/src/modules/acceptance/acceptance.routes.js` (route, request-response)

**Analog:** `server/src/modules/checklists/checklists.routes.js` (lines 1-15)

**Full pattern** (checklists.routes.js lines 1-15):
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as checklistsController from './checklists.controller.js'

const router = Router()

router.use(authenticate)

router.get('/tasks/:taskId/checklist', checklistsController.getChecklist)
router.post('/tasks/:taskId/checklist', checklistsController.createItem)
router.patch('/tasks/:taskId/checklist/reorder', checklistsController.reorderItems)
router.patch('/checklist/:itemId', checklistsController.updateItem)
router.delete('/checklist/:itemId', checklistsController.deleteItem)

export default router
```

**Adaptation for acceptance.routes.js:**
```javascript
// Replace checklist paths with acceptance equivalents.
// IMPORTANT: specific routes before parameterized — review endpoints come BEFORE /:itemId
router.get('/tasks/:taskId/acceptance', acceptanceController.getAcceptanceCriteria)
router.post('/tasks/:taskId/acceptance', acceptanceController.createItem)
router.patch('/acceptance/:itemId', acceptanceController.updateItem)    // pass/fail toggle (PO only in service)
router.delete('/acceptance/:itemId', acceptanceController.deleteItem)
// Review workflow — task-scoped action routes
router.post('/tasks/:taskId/review/submit', acceptanceController.submitForReview)
router.post('/tasks/:taskId/review/approve', acceptanceController.approveReview)
router.post('/tasks/:taskId/review/reject', acceptanceController.rejectReview)
```

---

### `server/src/modules/acceptance/acceptance.controller.js` (controller, request-response)

**Analog:** `server/src/modules/checklists/checklists.controller.js` (entire file — 77 lines)

**Zod validate helper pattern** (checklists.controller.js lines 20-29):
```javascript
function validate(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) {
    const err = new Error('Datos de entrada inválidos.')
    err.status = 422
    err.details = result.error.flatten().fieldErrors
    throw err
  }
  return result.data
}
```

**Imports pattern** (checklists.controller.js lines 1-2):
```javascript
import { z } from 'zod'
import * as checklistsService from './checklists.service.js'
```

**Schema definitions pattern** (checklists.controller.js lines 4-18):
```javascript
const createItemSchema = z.object({
  text: z.string().min(1, 'El texto es requerido.').max(500),
})

const updateItemSchema = z.object({
  text: z.string().min(1).max(500).optional(),
  completed: z.boolean().optional(),
})
```

**Handler pattern** (checklists.controller.js lines 31-47):
```javascript
// GET handler — no body validation
export async function getChecklist(req, res, next) {
  try {
    const items = await checklistsService.getChecklist(req.params.taskId, req.user.sub)
    res.json(items)
  } catch (err) {
    next(err)
  }
}

// POST handler — validate body, return 201
export async function createItem(req, res, next) {
  try {
    const data = validate(createItemSchema, req.body)
    const item = await checklistsService.createItem(req.params.taskId, req.user.sub, data)
    res.status(201).json(item)
  } catch (err) {
    next(err)
  }
}

// DELETE handler — return 204
export async function deleteItem(req, res, next) {
  try {
    await checklistsService.deleteItem(req.params.itemId, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
```

**New schemas for acceptance controller:**
```javascript
// AC-specific schemas to add
const createAcSchema = z.object({
  description: z.string().min(1, 'La descripción es requerida.').max(1000),
})

const updateAcSchema = z.object({
  passed: z.boolean().optional(),
  description: z.string().min(1).max(1000).optional(),
})

const rejectSchema = z.object({
  reason: z.string().min(1, 'Se requiere una razón para rechazar.').max(2000),
})
```

---

### `server/src/modules/acceptance/acceptance.service.js` (service, request-response)

**Analog:** `server/src/modules/checklists/checklists.service.js` (entire file — 79 lines)

**Imports pattern** (checklists.service.js lines 1-7):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'
```

**Additional imports for acceptance.service.js:**
```javascript
// acceptance.service.js imports — adds permissions not in checklists, adds socket and quality-gate
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireSameCompany,
  requireProductOwner,
} from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'
```

**Helper function pattern** (checklists.service.js lines 9-21):
```javascript
// checklists uses a shared helper to avoid repeating task lookup + auth
async function getTaskAndValidateMember(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) {
    const err = new Error('Tarea no encontrada.')
    err.status = 404
    throw err
  }
  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  return { task, member }
}
```

**emitToProject pattern** (sprints.service.js lines 130, 163):
```javascript
// Always call AFTER the DB write / transaction, not inside it
emitToProject(sprint.projectId, 'sprint:started', { sprintId })  // line 130
emitToProject(sprint.projectId, 'sprint:completed', { sprintId }) // AFTER transaction (line 163)
```

**State machine error pattern** (sprints.service.js lines 97-101 and 144-148):
```javascript
// Guard invalid status transitions with 409 Conflict
if (sprint.status !== 'PLANNING') {
  const err = new Error('Solo se puede iniciar un sprint en planificación.')
  err.status = 409
  throw err
}
// Same pattern for IN_REVIEW check in submitForReview / approveReview / rejectReview
```

---

### `server/src/modules/dod/dod.routes.js` (route, request-response)

**Analog:** `server/src/modules/checklists/checklists.routes.js`

**Adaptation for dod.routes.js:**
```javascript
// DoD template is project-scoped (not task-scoped) for template CRUD
// Task-scoped for reading/updating task completion state
router.get('/projects/:projectId/dod', dodController.getTemplate)
router.post('/projects/:projectId/dod/items', dodController.createItem)
router.patch('/dod/items/:itemId', dodController.updateItem)
router.delete('/dod/items/:itemId', dodController.deleteItem)
router.patch('/projects/:projectId/dod/reorder', dodController.reorderItems)
// Task-scoped completion routes
router.get('/tasks/:taskId/dod', dodController.getDodForTask)
router.patch('/tasks/:taskId/dod/:dodItemId', dodController.toggleCompletion)
```

---

### `server/src/modules/dod/dod.controller.js` (controller, request-response)

**Analog:** `server/src/modules/checklists/checklists.controller.js`

Same `validate()` helper, same `try/catch/next` structure, same Zod schema approach. Only schema definitions differ:

```javascript
// dod controller schemas
const createDodItemSchema = z.object({
  text: z.string().min(1, 'El texto es requerido.').max(500),
})

const toggleCompletionSchema = z.object({
  completed: z.boolean(),
})

const reorderSchema = z.array(
  z.object({
    id: z.string(),
    order: z.number().int().min(0),
  })
)
```

---

### `server/src/modules/dod/dod.service.js` (service, CRUD)

**Analog:** `server/src/modules/checklists/checklists.service.js`

**Key differences from checklists:**
1. Template is project-scoped, not task-scoped — guard with `requireScrumMaster` instead of `requireNotViewer`
2. `getDodForTask` reads `TaskDodCompletion` records (snapshotted at sprint start), joining to `DodItem` for text
3. `toggleCompletion` updates `TaskDodCompletion.completed` (no guard on who can toggle — any project member)

**requireScrumMaster import** (permissions.js lines 99-105):
```javascript
export function requireScrumMaster(member) {
  if (!member || member.scrumRole !== 'SCRUM_MASTER') {
    const err = new Error('Se requiere rol de Scrum Master.')
    err.status = 403
    throw err
  }
}
```

**Array-form transaction pattern (for reorderItems)** (checklists.service.js lines 67-78):
```javascript
// Use array form (not callback form) for simple reorder — no tx reference needed
await prisma.$transaction(
  updates.map((u) =>
    prisma.checklistItem.update({
      where: { id: u.id },
      data: { order: u.order },
    })
  )
)
return prisma.checklistItem.findMany({
  where: { taskId },
  orderBy: { order: 'asc' },
})
```

---

### `server/src/modules/sprints/sprints.service.js` — `startSprint` modification

**Analog (within same file):** `completeSprint()` lines 150-161 — the callback-form transaction pattern

**Exact callback-form transaction pattern** (sprints.service.js lines 150-161):
```javascript
const result = await prisma.$transaction(async (tx) => {
  const completed = await tx.sprint.update({
    where: { id: sprintId },
    data: { status: 'COMPLETED' },
  })
  await tx.task.updateMany({
    where: { sprintId, status: { not: 'DONE' } },
    data: { sprintId: null, committedAt: null },
  })
  // TODO (Phase 5): call snapshotSprintMetrics(sprintId, tx) here
  return completed
})
```

**P2002 catch that must be preserved** (sprints.service.js lines 116-128):
```javascript
// Current try/catch wraps the bare prisma.sprint.update — must be extended to wrap the transaction
let updated
try {
  updated = await prisma.sprint.update({
    where: { id: sprintId },
    data: { status: 'ACTIVE' },
  })
} catch (e) {
  if (e.code === 'P2002') {
    const err = new Error('Ya existe un sprint activo en este proyecto.')
    err.status = 409
    throw err
  }
  throw e
}
// Phase 3: replace the bare update above with prisma.$transaction(async (tx) => { ... })
// Keep P2002 catch — it is the DB-level duplicate active sprint guard (SPRT-02)
```

**createMany with skipDuplicates pattern** (used in Phase 2 completeSprint for consistency, Phase 3 new):
```javascript
// Inside the startSprint transaction — createMany is a single round-trip
await tx.taskDodCompletion.createMany({
  data: sprintTasks.flatMap((task) =>
    dodItems.map((item) => ({
      taskId: task.id,
      dodItemId: item.id,
      completed: false,
    }))
  ),
  skipDuplicates: true,
})
```

---

### `server/src/modules/tasks/tasks.service.js` — assertDodAcClear insertions

**Self-analog: exact insertion points confirmed by reading the file**

**Path 1 — `updateStatus()` (lines 156-170):**
```javascript
// Current function (line 156-170):
export async function updateStatus(taskId, userId, status) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)
  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  // INSERT HERE (before prisma.task.update):
  if (status === 'DONE') {
    await assertDodAcClear(taskId)
  }

  return prisma.task.update({
    where: { id: taskId },
    data: { status },
  })
}
```

**Path 2 — `updateTask()` (lines 107-142):**
```javascript
// INSERT after the storyPoints lock check (line 129), before prisma.task.update (line 131):
if (data.status === 'DONE') {
  await assertDodAcClear(taskId)
}

return prisma.task.update({ ... })
```

**Path 3 — `reorderTasks()` (lines 172-212):** The current transaction uses array form. Must switch to callback form to pass `tx`:
```javascript
// Current array form (lines 195-205) — MUST be replaced with callback form:
await prisma.$transaction(
  updates.map((u) => prisma.task.update({ ... }))
)

// Phase 3 callback form (enables passing tx to assertDodAcClear):
await prisma.$transaction(async (tx) => {
  for (const u of updates) {
    if (u.status === 'DONE') {
      await assertDodAcClear(u.id, tx)  // pass tx — atomic check + write
    }
    await tx.task.update({
      where: { id: u.id },
      data: {
        order: u.order,
        ...(u.status ? { status: u.status } : {}),
      },
    })
  }
})
```

**Import to add at top of tasks.service.js:**
```javascript
import { assertDodAcClear } from '../../lib/quality-gate.js'
```

---

### `server/src/app.js` — route registration

**Analog:** lines 63-70 (Phase 2 route registration block)

**Exact pattern to replicate** (app.js lines 63-70):
```javascript
// ─── Phase 2 routes ───────────────────────────────────────────────────────────
app.use('/api', sprintsRoutes)
app.use('/api', backlogRoutes)
app.use('/api', tasksRoutes)
app.use('/api', checklistsRoutes)
app.use('/api', bugsRoutes)
app.use('/api', timeLogsRoutes)
app.use('/api', labelsRoutes)
```

**Phase 3 additions (insert import at top, append to route block):**
```javascript
// Import block additions (top of file):
import acceptanceRoutes from './modules/acceptance/acceptance.routes.js'
import dodRoutes from './modules/dod/dod.routes.js'

// Route block additions:
// ─── Phase 3 routes ───────────────────────────────────────────────────────────
app.use('/api', acceptanceRoutes)
app.use('/api', dodRoutes)
```

---

### `server/tests/quality-gate.test.js` (test)

**Analog:** `server/tests/sprints.test.js` (entire file — 136 lines)

**Mock setup pattern** (sprints.test.js lines 1-13):
```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    sprint: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
```

**quality-gate.test.js mock additions — must include new models:**
```javascript
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn() },
    sprint: { findUnique: vi.fn() },
    acceptanceCriteria: { count: vi.fn() },
    taskDodCompletion: { count: vi.fn() },
    $transaction: vi.fn(),
  },
}))
```

**it.todo pattern** (sprints.test.js line 99):
```javascript
it.todo('ROLE-05: startSprint rejects with 403 when member has DEVELOPER scrumRole')
// Use it.todo() for test stubs not yet implemented
```

**Service test pattern with mock resolved values** (sprints.test.js lines 103-109):
```javascript
it('SPRT-02: returns 409 when starting a second sprint (service check)', async () => {
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'PLANNING' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'OWNER' })
  prisma.sprint.findFirst.mockResolvedValue({ id: 'active-sprint', status: 'ACTIVE' })
  await expect(startSprint('sprint-1', 'user-1')).rejects.toMatchObject({ status: 409 })
})
```

**Transaction mock pattern** (sprints.test.js lines 117-125):
```javascript
prisma.$transaction.mockImplementation(async (fn) => {
  const tx = {
    sprint: { update: vi.fn().mockResolvedValue({ id: 'sprint-1', status: 'COMPLETED' }) },
    task: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
  }
  return fn(tx)
})
```

---

### `server/tests/acceptance.test.js` (test)

**Analog:** `server/tests/backlog.test.js` + `server/tests/sprints.test.js`

**Mock setup for acceptance tests — models needed:**
```javascript
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn() },
    sprint: { findUnique: vi.fn() },
    acceptanceCriteria: { findMany: vi.fn(), create: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))
```

**beforeEach clear pattern** (sprints.test.js lines 24-26):
```javascript
beforeEach(() => vi.clearAllMocks())
// Required in any describe block that mocks prisma — prevents bleedthrough between tests
```

---

### `server/tests/dod.test.js` (test)

**Mock setup for dod tests — models needed:**
```javascript
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findMany: vi.fn() },
    sprint: { findUnique: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
    dodItem: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn(), update: vi.fn() },
    dodTemplate: { findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn() },
    taskDodCompletion: { findMany: vi.fn(), createMany: vi.fn(), update: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(),
  },
}))
```

---

### `client/src/components/task/AcceptanceCriteria.jsx` (component, request-response)

**Analog:** `client/src/components/kanban/ChecklistSection.jsx` (entire file — 99 lines)

**Imports pattern** (ChecklistSection.jsx lines 1-2):
```javascript
import { useState } from 'react'
import * as checklistsApi from '../../api/checklists.api.js'
```

**State + handler pattern** (ChecklistSection.jsx lines 4-33):
```javascript
export default function ChecklistSection({ taskId, items = [], onRefresh }) {
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)

  // ... computed values (total, done, progress) ...

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newText.trim()) return
    setAdding(true)
    try {
      await checklistsApi.createItem(taskId, { text: newText.trim() })
      setNewText('')
      onRefresh()  // ← parent owns data; component triggers refresh, not local state update
    } finally {
      setAdding(false)
    }
  }

  const handleToggle = async (item) => {
    await checklistsApi.updateItem(item.id, { completed: !item.completed })
    onRefresh()
  }
  // ... handleDelete ...
}
```

**List item render pattern** (ChecklistSection.jsx lines 55-79):
```javascript
// Each item: checkbox + text + delete button (group-hover reveal)
<div key={item.id} className="flex items-start gap-2 group">
  <input
    type="checkbox"
    checked={item.completed}
    onChange={() => handleToggle(item)}
    className="mt-0.5 accent-indigo-500 cursor-pointer"
  />
  <span className={`text-sm flex-1 ${
    item.completed ? 'line-through text-gray-500' : 'text-gray-300'
  }`}>
    {item.text}
  </span>
  <button
    onClick={() => handleDelete(item.id)}
    className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all text-xs"
  >
    ✕
  </button>
</div>
```

**AcceptanceCriteria.jsx adaptation differences:**
- Props: `{ taskId, items, onRefresh, currentMember, task }` — need `currentMember.scrumRole` and `task.status` for conditional rendering
- Toggle is PO-only: `disabled={currentMember?.scrumRole !== 'PRODUCT_OWNER'}` on the checkbox
- Add/delete is available to any non-viewer (not PO-only)
- Replace `completed` with `passed` boolean — same visual pattern, different semantics
- "Submit for Review" button visible when `currentMember.scrumRole === 'DEVELOPER'` and `task.sprint?.status === 'ACTIVE'`
- Rejection banner: `task.rejectionReason && <div className="...yellow callout...">` rendered above the list
- Approve/Reject buttons: visible when `currentMember.scrumRole === 'PRODUCT_OWNER'` and `task.status === 'IN_REVIEW'`
- Non-optimistic actions (submit/approve/reject): follow SprintHeader.jsx `loading` + `error` state pattern

---

### `client/src/components/task/DefinitionOfDone.jsx` (component, request-response)

**Analogs:** `ChecklistSection.jsx` (item list) + `SprintHeader.jsx` (non-optimistic action buttons)

**Non-optimistic action button pattern** (SprintHeader.jsx lines 16-31):
```javascript
// SprintHeader: loading + error local state; no optimistic store update
const [loading, setLoading] = useState(false)
const [error, setError] = useState(null)

const handleStartSprint = async () => {
  setLoading(true)
  setError(null)
  try {
    const updated = await sprintsApi.startSprint(sprint.id)
    setActiveSprint(updated)
    await fetchSprints(projectId)  // re-fetch — no optimistic update
  } catch (err) {
    setError(err.response?.data?.error ?? 'No se pudo iniciar el sprint. Intenta de nuevo.')
  } finally {
    setLoading(false)
  }
}
```

**Error display pattern** (SprintHeader.jsx lines 124-126):
```javascript
{error && (
  <p className="text-sm text-red-400 mt-1">Error: {error}</p>
)}
```

**DefinitionOfDone.jsx specifics:**
- Props: `{ taskId, items, onRefresh, currentMember }` — `items` are `TaskDodCompletion` records with joined `dodItem.text`
- Toggle completion: available to all project members (DEV, PO, SM) — no role gate
- Blocking modal state: `const [showDodModal, setShowDodModal] = useState(false)` — modal renders inline (not a portal)
- 422 error displayed INSIDE the modal (not a toast), modal stays open
- Pattern: `err.response?.data?.error` to extract the Spanish error message from the server

---

### `client/src/api/acceptance.api.js` (utility, request-response)

**Analog:** `client/src/api/checklists.api.js` (entire file — 13 lines)

**Full pattern** (checklists.api.js lines 1-13):
```javascript
import api from './axios.js'

export const getChecklist = (taskId) =>
  api.get(`/tasks/${taskId}/checklist`).then((r) => r.data)

export const createItem = (taskId, data) =>
  api.post(`/tasks/${taskId}/checklist`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/checklist/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/checklist/${itemId}`)

export const reorderItems = (taskId, updates) =>
  api.patch(`/tasks/${taskId}/checklist/reorder`, updates).then((r) => r.data)
```

**acceptance.api.js adaptation:**
```javascript
import api from './axios.js'

export const getAcceptanceCriteria = (taskId) =>
  api.get(`/tasks/${taskId}/acceptance`).then((r) => r.data)

export const createItem = (taskId, data) =>
  api.post(`/tasks/${taskId}/acceptance`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/acceptance/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/acceptance/${itemId}`)

export const submitForReview = (taskId) =>
  api.post(`/tasks/${taskId}/review/submit`).then((r) => r.data)

export const approveReview = (taskId) =>
  api.post(`/tasks/${taskId}/review/approve`).then((r) => r.data)

export const rejectReview = (taskId, data) =>
  api.post(`/tasks/${taskId}/review/reject`, data).then((r) => r.data)
```

---

### `client/src/api/dod.api.js` (utility, request-response)

**Analog:** `client/src/api/checklists.api.js`

```javascript
import api from './axios.js'

export const getTemplate = (projectId) =>
  api.get(`/projects/${projectId}/dod`).then((r) => r.data)

export const createItem = (projectId, data) =>
  api.post(`/projects/${projectId}/dod/items`, data).then((r) => r.data)

export const updateItem = (itemId, data) =>
  api.patch(`/dod/items/${itemId}`, data).then((r) => r.data)

export const deleteItem = (itemId) => api.delete(`/dod/items/${itemId}`)

export const reorderItems = (projectId, updates) =>
  api.patch(`/projects/${projectId}/dod/reorder`, updates).then((r) => r.data)

export const getDodForTask = (taskId) =>
  api.get(`/tasks/${taskId}/dod`).then((r) => r.data)

export const toggleCompletion = (taskId, dodItemId, data) =>
  api.patch(`/tasks/${taskId}/dod/${dodItemId}`, data).then((r) => r.data)
```

---

### `client/src/components/kanban/TaskDetail.jsx` — tab extension

**Self-analog, lines 17 and 276-298**

**Current TABS array** (line 17):
```javascript
const TABS = ['Info', 'Checklist', 'Bug', 'Tiempo', 'Labels']
```

**Phase 3 replacement:**
```javascript
const TABS = ['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']
```

**Tab render pattern** (lines 276-298):
```javascript
{activeTab === 'Checklist' && (
  <ChecklistSection
    taskId={fullTask.id}
    items={fullTask.checklist ?? []}
    onRefresh={refreshFullTask}
  />
)}
// Add alongside existing tab renders:
{activeTab === 'Criterios' && (
  <AcceptanceCriteria
    taskId={fullTask.id}
    items={fullTask.acceptanceCriteria ?? []}
    onRefresh={refreshFullTask}
    currentMember={currentMember}   // derive from useProjectStore + useAuthStore
    task={fullTask}
  />
)}
{activeTab === 'DoD' && (
  <DefinitionOfDone
    taskId={fullTask.id}
    items={fullTask.dodCompletions ?? []}
    onRefresh={refreshFullTask}
    currentMember={currentMember}
  />
)}
```

**Note:** `fullTask` is fetched by `getTask()` in `tasks.service.js`. The `getTask` include block (lines 82-95) must be extended to include `acceptanceCriteria` and `dodCompletions` relations so the drawer has data without extra API calls.

---

### `client/src/components/kanban/KanbanBoard.jsx` — non-optimistic DONE drag

**Self-analog, `handleDragEnd` lines 54-105**

**Current optimistic path** (lines 72-104):
```javascript
// Optimistic update (line 74) — MUST be conditioned away for DONE target
moveTask(taskId, targetStatus, projectId)

try {
  if (sourceStatus !== targetStatus) {
    await updateTaskStatus(taskId, targetStatus)
  }
  // ... reorder logic ...
} catch {
  fetchTasks(projectId)  // revert on error
}
```

**Phase 3 modified handleDragEnd:**
```javascript
const handleDragEnd = async ({ active, over }) => {
  setActiveTask(null)
  if (!over) return
  // ... (task lookup, targetStatus determination — unchanged) ...

  if (targetStatus === 'DONE') {
    // Non-optimistic path for DONE — do NOT call moveTask() here
    // Open the DoD modal; modal submits the API call when user confirms
    // If server returns 422: modal stays open, error displayed inline (not toast)
    // If server returns 200: THEN call moveTask() or fetchTasks() to update store
    openDodModal({ taskId, targetStatus, reorderUpdates })
    return
  }

  // Optimistic path for all non-DONE columns (unchanged)
  moveTask(taskId, targetStatus, projectId)
  try {
    if (sourceStatus !== targetStatus) {
      await updateTaskStatus(taskId, targetStatus)
    }
    await reorderTasks(/* reorder updates */)
  } catch {
    fetchTasks(projectId)
  }
}
```

**DoD modal state** (new local state in KanbanBoard):
```javascript
const [dodModal, setDodModal] = useState(null) // null or { taskId, targetStatus, reorderUpdates }
const openDodModal = (payload) => setDodModal(payload)
const closeDodModal = () => setDodModal(null)
```

---

### `client/src/pages/ProjectSettingsPage.jsx` — DoD tab addition

**Self-analog (full file — 101 lines) + BacklogPage.jsx for tab state pattern**

**Current structure:** single section, no tab state (lines 39-99). Phase 3 adds a tab bar with `['Miembros', 'DoD']`.

**Tab state pattern (from BacklogPage.jsx line 145 or TaskDetail.jsx line 80):**
```javascript
const [activeTab, setActiveTab] = useState('Miembros')
```

**Tab bar render (copy from TaskDetail.jsx lines 150-164):**
```javascript
// Tab buttons — same Tailwind classes as TaskDetail for visual consistency
<div className="flex border-b border-gray-800 mb-6">
  {['Miembros', 'DoD'].map((tab) => (
    <button
      key={tab}
      onClick={() => setActiveTab(tab)}
      className={`px-4 py-2.5 text-sm font-medium transition-colors ${
        activeTab === tab
          ? 'text-indigo-400 border-b-2 border-indigo-400'
          : 'text-gray-500 hover:text-gray-300'
      }`}
    >
      {tab}
    </button>
  ))}
</div>
```

**Role check pattern** (ProjectSettingsPage.jsx lines 21-23):
```javascript
// Existing pattern for canEditRoles — DoD tab uses same scrumRole check
const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
const canEditRoles = currentMember?.role === ProjectRole.OWNER || currentMember?.role === ProjectRole.ADMIN
// Phase 3 addition:
const isScrumMaster = currentMember?.scrumRole === ScrumRole.SCRUM_MASTER
// DoD tab content only fully editable for isScrumMaster; all members can view
```

**DoD tab sortable pattern — from BacklogPage.jsx lines 162-173:**
```javascript
// @dnd-kit/sortable for DoD item list in settings tab
const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
)

const handleDragEnd = ({ active, over }) => {
  if (!over || active.id === over.id) return
  const oldIndex = items.findIndex((t) => t.id === active.id)
  const newIndex = items.findIndex((t) => t.id === over.id)
  if (oldIndex === -1 || newIndex === -1) return
  const reordered = arrayMove(items, oldIndex, newIndex)
  // Call reorderItems API then refresh
}
```

**useSortable item pattern** (BacklogPage.jsx lines 27-28):
```javascript
const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }
```

---

## Shared Patterns

### Authentication Middleware
**Source:** `server/src/modules/checklists/checklists.routes.js` line 7, `server/src/modules/tasks/tasks.routes.js` line 7
**Apply to:** All new route files (acceptance.routes.js, dod.routes.js)
```javascript
router.use(authenticate)  // Applied as middleware to entire router, before any route handlers
```

### Permission Guard Sequence (service functions)
**Source:** `server/src/modules/checklists/checklists.service.js` lines 9-21, `server/src/modules/tasks/tasks.service.js` lines 18-24
**Apply to:** ALL exported service functions in acceptance.service.js and dod.service.js
```javascript
// Standard sequence — always in this order:
// 1. Find the resource (task/project), throw 404 if missing
// 2. requireSameCompany(project, userId)  — tenant isolation
// 3. getProjectMember(projectId, userId)  — get membership record
// 4. requireProjectMember(member)         — must be a member
// 5. requireNotViewer(member) / requireScrumMaster(member) / requireProductOwner(member) — role check
```

### Error Object Pattern (Spanish messages)
**Source:** Throughout `server/src/modules/tasks/tasks.service.js` and `server/src/modules/sprints/sprints.service.js`
**Apply to:** ALL new service files, quality-gate.js
```javascript
// Always: create Error, set .status, throw
const err = new Error('Tarea no encontrada.')
err.status = 404
throw err

// For gate violations — 422 status
const err = new Error('La tarea tiene X criterio(s) de aceptación sin aprobar.')
err.status = 422
throw err

// For state machine violations — 409 status
const err = new Error('Solo se pueden rechazar tareas en revisión.')
err.status = 409
throw err
```

### Controller Error Handling (try/catch/next)
**Source:** `server/src/modules/checklists/checklists.controller.js` lines 31-50
**Apply to:** ALL controller handlers in acceptance.controller.js and dod.controller.js
```javascript
export async function handlerName(req, res, next) {
  try {
    const data = validate(schema, req.body)  // omit if no body
    const result = await service.method(req.params.id, req.user.sub, data)
    res.json(result)  // or res.status(201).json(result) for creates, res.status(204).send() for deletes
  } catch (err) {
    next(err)  // always — global error handler in app.js formats the response
  }
}
```

### emitToProject Pattern
**Source:** `server/src/modules/sprints/sprints.service.js` lines 130, 163
**Apply to:** acceptance.service.js (submitForReview, approveReview, rejectReview), dod.service.js (toggleCompletion)
```javascript
import { emitToProject } from '../../lib/socket.js'

// Always call AFTER the DB write, never inside a transaction body
emitToProject(projectId, 'event:name', { payload })
// Event names for Phase 3: 'acceptance:updated', 'review:submitted', 'dod:updated'
```

### Non-Optimistic Action (client)
**Source:** `client/src/components/sprint/SprintHeader.jsx` lines 16-31
**Apply to:** Submit for Review, Approve, Reject buttons in AcceptanceCriteria.jsx; DoD modal submit in KanbanBoard.jsx
```javascript
const [loading, setLoading] = useState(false)
const [error, setError] = useState(null)

const handleAction = async () => {
  setLoading(true)
  setError(null)
  try {
    await apiCall()
    onRefresh()  // re-fetch from server — never optimistically update store
  } catch (err) {
    setError(err.response?.data?.error ?? 'Error al realizar la acción.')
  } finally {
    setLoading(false)
  }
}
// Disabled button while loading:
// disabled={loading}
// className="... disabled:opacity-50 ..."
```

### Vitest Mock Setup
**Source:** `server/tests/sprints.test.js` lines 1-17
**Apply to:** quality-gate.test.js, acceptance.test.js, dod.test.js
```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    // List each model.method the service under test calls
    modelName: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), ... },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
// Import guards and service functions AFTER the mock
import { serviceFunction } from '../src/modules/feature/feature.service.js'

// Inside each describe block:
beforeEach(() => vi.clearAllMocks())
```

---

## No Analog Found

All files have analogs. No "no analog found" entries.

---

## Metadata

**Analog search scope:** `server/src/modules/`, `server/src/lib/`, `server/tests/`, `client/src/components/`, `client/src/api/`, `client/src/pages/`
**Files scanned:** 16 source files read directly
**Pattern extraction date:** 2026-04-18
