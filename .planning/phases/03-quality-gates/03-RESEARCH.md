# Phase 3: Quality Gates — Research

**Researched:** 2026-04-18
**Domain:** Server-side DONE gate enforcement, Acceptance Criteria workflow, Definition of Done snapshot pattern
**Confidence:** HIGH (all claims verified against codebase or official sources)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Acceptance Criteria get their own tab in `TaskDetail` — label: **Criterios** (consistent with Spanish UI). This is the 6th tab alongside Info, Checklist, Bug, Tiempo, Labels.
- **D-02:** AC items follow the same visual pattern as `ChecklistSection.jsx` (list + checkbox-style toggle) but with pass/fail semantics instead of done/undone. The toggle is PO-only — DEVELOPERs can view but not mark pass/fail.
- **D-03:** "Submit for Review" button lives in the Criterios tab, visible to DEVELOPER role only. Non-optimistic — waits for server before updating status. Button only active when task is in an active sprint.
- **D-04:** DoD items get their own tab in `TaskDetail` — label: **DoD**. Developers can see snapshotted items and mark them complete at any time during the sprint.
- **D-05:** Before any DONE transition (drag-to-DONE or status change), a **blocking modal** appears listing all DoD items with their completion state. Developer can tick uncomplete items from within the modal. Submitting the modal sends the status update — server is the authority. 422 rejection reason is displayed prominently inside the modal (not a toast). Card/status does not update until server confirms.
- **D-06:** The project DoD template is managed in **Project Settings → new "DoD" tab** (SCRUM_MASTER only). The Members tab is already there from Phase 2; DoD becomes the second tab.
- **D-07:** DoD items in the template are **ordered** — SM can drag-to-reorder using existing `@dnd-kit/sortable` pattern. Order is preserved when snapshotted.
- **D-08:** **Submit for Review:** Developer clicks "Submit for Review" in the Criterios tab → task status changes to IN_REVIEW. Non-optimistic — server must confirm before UI updates.
- **D-09:** **PO approve/reject:** When PO opens a task in IN_REVIEW status, the Criterios tab shows **Approve** and **Reject** buttons alongside AC items. No separate review queue page.
- **D-10:** **Rejection reason:** Required text input when PO clicks Reject. After rejection, task returns to IN_PROGRESS. Rejection reason displayed as inline callout/banner in Criterios tab when Developer re-opens task.
- **D-11:** `assertDodAcClear` fires on all three server code paths: `updateStatus()`, `updateTask()` (when body includes `status`), `reorderTasks()` (when destination is DONE). Returns HTTP 422 with descriptive message.
- **D-12:** Drag-to-DONE via Kanban is **non-optimistic** — card must not move until server confirms. On 422, card stays in its original column and the DoD modal re-opens (or prominent error shown inline).

### Claude's Discretion

- Location of `assertDodAcClear` utility — `server/src/lib/quality-gate.js` vs extending `permissions.js`. Planner decides.
- AC item ordering (creation-order vs draggable) — deferred to planner; task description suggests simple `order` field but no drag requirement specified.
- `firstReviewPassedAt` field recording — recorded inside `acceptance.service.markPassed()` when all AC are first marked passed. Planner specifies exact logic.
- Socket.IO events (`acceptance:updated`, `review:submitted`) — standard `emitToProject` pattern, planner wires them.

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.

</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| QUAL-01 | Each task has an Acceptance Criteria checklist with structured items (not free text) | AcceptanceCriteria model + acceptance module CRUD. ChecklistSection.jsx pattern reuse confirmed. |
| QUAL-02 | Project has a Definition of Done template managed by the Scrum Master | DodTemplate + DodItem models + dod module CRUD. requireScrumMaster guard already in permissions.js. |
| QUAL-03 | DoD template snapshotted to each task when sprint starts — retroactive template changes do not affect in-progress tasks | startSprint() has TODO comment at line 129 of sprints.service.js. TaskDodCompletion model needed. Snapshot happens inside prisma.$transaction in startSprint. |
| QUAL-04 | Server blocks DONE if any AC or DoD items are incomplete — enforced on ALL code paths | Three code paths confirmed in tasks.service.js: updateStatus() (line 156), updateTask() (line 107, when data.status provided), reorderTasks() (line 172, when u.status === 'DONE'). All three need assertDodAcClear. |
| QUAL-05 | Developer can submit a task for AC review (status: IN_REVIEW) | IN_REVIEW already in TaskStatus enum (confirmed in schema.prisma and enums.js). submitForReview transitions status. Non-optimistic per D-08. |
| QUAL-06 | Product Owner can approve or reject AC review; rejection returns task to IN_PROGRESS with reason | requireProductOwner guard ready in permissions.js (line 91). Rejection reason field needed on Task or separate model. |

</phase_requirements>

---

## Summary

Phase 3 adds the quality enforcement layer that makes SGestion's core differentiator real: no task can be marked DONE unless its Acceptance Criteria are PO-approved and all Definition of Done items are checked. The schema needs four new models (`AcceptanceCriteria`, `DodTemplate`, `DodItem`, `TaskDodCompletion`) and one new field (`firstReviewPassedAt` on Task). Two new server modules (`acceptance/` and `dod/`) follow the established `routes → controller → service` pattern. Two new client components (`AcceptanceCriteria.jsx`, `DefinitionOfDone.jsx`) extend `TaskDetail.jsx`.

The most critical implementation risk is the three-code-path gate. Examination of `tasks.service.js` confirms three distinct functions that can set `status = 'DONE'`: `updateStatus()` (explicit status endpoint), `updateTask()` (general update that accepts status in body), and `reorderTasks()` (drag-and-drop that sets `status` on each update object). All three must call the same `assertDodAcClear(taskId, tx)` utility — no inline logic.

The second critical risk is the DoD snapshot timing. `sprints.service.startSprint()` currently sets sprint status to ACTIVE but has no transaction and no snapshot logic (confirmed by reading the file: `prisma.sprint.update` is called directly, not wrapped in `prisma.$transaction`). Phase 3 must refactor `startSprint` to use a transaction that atomically updates sprint status AND creates `TaskDodCompletion` records for every task in the sprint.

**Primary recommendation:** Build in this order — (1) schema migration and `assertDodAcClear` utility, (2) integrate gate into all three task code paths, (3) `acceptance/` module, (4) `dod/` module + `startSprint` refactor, (5) client components.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| DONE gate enforcement | API / Backend | — | Server is sole authority; client modal is UX affordance only |
| AC item CRUD | API / Backend | Browser / Client | Server owns pass/fail state; client renders and sends mutations |
| AC pass/fail toggle | Browser / Client | API / Backend | PO role check on server; client shows toggle conditionally |
| Submit for review (IN_REVIEW transition) | API / Backend | Browser / Client | Non-optimistic; server owns status state machine |
| PO approve/reject | API / Backend | Browser / Client | requireProductOwner guard on server; Criterios tab shows buttons |
| Rejection reason storage | API / Backend | — | Stored on Task model, returned via getTask include |
| DoD template CRUD | API / Backend | Browser / Client | SCRUM_MASTER only; managed in Project Settings DoD tab |
| DoD template drag-to-reorder | Browser / Client | API / Backend | @dnd-kit/sortable on client; server stores final order |
| DoD snapshot at sprint start | API / Backend | — | Inside prisma.$transaction in startSprint; client has no role |
| DoD completion per-task | API / Backend | Browser / Client | TaskDodCompletion records on server; DoD tab renders them |
| DoD blocking modal (DONE pre-check) | Browser / Client | — | UX affordance; gate still fires server-side regardless |
| Socket.IO broadcast | API / Backend | Browser / Client | emitToProject on server; client listens and refreshes |

---

## Standard Stack

### Core (no new dependencies required)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma | ^6.0.0 | ORM, migrations, transactions | Already installed; `prisma.$transaction` used for startSprint refactor |
| Express + Zod | ^4.21.2 / ^3.24.1 | Route handling and controller validation | Established pattern; all controllers use Zod schemas |
| @dnd-kit/sortable | (installed) | DoD template drag-to-reorder | Already wired in BacklogPage.jsx; same SortableContext pattern |
| Socket.IO | ^4.8.1 | Real-time AC/review events | `emitToProject` wrapper already in server/src/lib/socket.js |
| Zustand | (installed) | Client state for AC and DoD | Established store pattern; `useTaskStore` as model |
| Tailwind CSS | (installed) | Styling for new components | All existing components use Tailwind utility classes |

**Installation:** No new packages required. All capabilities already in dependency tree.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| quality-gate.js (new lib file) | Inlining in permissions.js | Separate file is cleaner; permissions.js is pure auth — DONE gate is domain logic. Planner's call per Claude's Discretion. |
| Simple creation-order AC items | @dnd-kit draggable AC | D-07 only requires draggable DoD template items, not AC items. AC ordering by `order` field (increment on create) is sufficient. |

---

## Architecture Patterns

### System Architecture Diagram

```
DONE Transition Request (drag / status dropdown / general update)
         │
         ▼
  [Browser: KanbanBoard / TaskDetail Info tab]
  - drag → calls updateTaskStatus(id, 'DONE')  OR  reorderTasks(updates)
  - status dropdown → calls updateTask(id, {status: 'DONE'})
  - DoD modal shown BEFORE API call (UX pre-check only)
         │
         ▼
  [Server: tasks.routes.js]
  PATCH /tasks/:id/status  →  updateStatus()
  PATCH /tasks/:id         →  updateTask()   (if body.status present)
  PATCH /tasks/reorder     →  reorderTasks() (if any u.status === 'DONE')
         │
         ├── assertDodAcClear(taskId, tx)  ←─── ALL THREE paths call this
         │         │
         │         ├── prisma.acceptanceCriteria.findMany(taskId)
         │         │   any item with passed=false → throw 422
         │         └── prisma.taskDodCompletion.findMany(taskId)
         │             any item with completed=false → throw 422
         │
         ├── [422] → response: { error: 'AC/DoD incompleto: ...' }
         │           Browser: card stays put, modal re-opens with error
         └── [200] → status updated, emitToProject('task:updated', ...)
                     Browser: Zustand store updated, card moves


AC Review Workflow:
  [Browser: Criterios tab]
  DEVELOPER: "Submit for Review" button
         │
         ▼
  POST /api/tasks/:id/review/submit
  acceptance.service.submitForReview(taskId, userId)
  - requireDeveloper(member)
  - task must have sprintId + sprint.status === 'ACTIVE'
  - task.status = IN_REVIEW
  - emitToProject('review:submitted', ...)
         │
         ▼
  [Browser: Criterios tab — PO view when status=IN_REVIEW]
  PO: Approve → POST /api/tasks/:id/review/approve
               acceptance.service.approveReview(taskId, userId)
               - requireProductOwner(member)
               - sets firstReviewPassedAt if not already set
               - task.status = DONE (triggers assertDodAcClear)
  PO: Reject  → POST /api/tasks/:id/review/reject  {reason: '...'}
               acceptance.service.rejectReview(taskId, userId, reason)
               - requireProductOwner(member)
               - task.status = IN_PROGRESS
               - task.rejectionReason = reason


DoD Snapshot at Sprint Start:
  [Server: sprints.service.startSprint()]
  Current: prisma.sprint.update({ status: 'ACTIVE' })  ← NO transaction
  Phase 3: prisma.$transaction(async (tx) => {
    tx.sprint.update({ status: 'ACTIVE' })
    tasks = tx.task.findMany({ sprintId })
    dodItems = tx.dodItem.findMany({ template.projectId })
    tx.taskDodCompletion.createMany({ data: tasks × dodItems })
  })
```

### Recommended Project Structure

```
server/src/
├── lib/
│   ├── permissions.js          # existing — requireProductOwner, requireScrumMaster, etc.
│   └── quality-gate.js         # NEW — assertDodAcClear(taskId, tx)
├── modules/
│   ├── tasks/
│   │   ├── tasks.service.js    # MODIFY — add assertDodAcClear calls in 3 functions
│   │   ├── tasks.controller.js # no change needed
│   │   └── tasks.routes.js     # no change needed
│   ├── sprints/
│   │   └── sprints.service.js  # MODIFY — refactor startSprint to use transaction + snapshot
│   ├── acceptance/             # NEW module
│   │   ├── acceptance.routes.js
│   │   ├── acceptance.controller.js
│   │   └── acceptance.service.js
│   └── dod/                    # NEW module
│       ├── dod.routes.js
│       ├── dod.controller.js
│       └── dod.service.js

client/src/
├── components/
│   └── task/                   # NEW directory
│       ├── AcceptanceCriteria.jsx   # AC list + pass/fail toggle + submit-for-review
│       └── DefinitionOfDone.jsx     # DoD tab content + blocking pre-DONE modal
├── api/
│   ├── acceptance.api.js       # NEW
│   └── dod.api.js              # NEW
└── pages/
    └── ProjectSettingsPage.jsx # MODIFY — add DoD tab alongside Members tab
```

### Pattern 1: assertDodAcClear Shared Utility

**What:** Single function called by all three DONE code paths. Checks DB state inside the ongoing transaction.
**When to use:** Any service function setting `status = 'DONE'`.

```javascript
// Source: verified against CLAUDE.md constraint + tasks.service.js codebase read
// File: server/src/lib/quality-gate.js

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

### Pattern 2: Integrating assertDodAcClear into All Three Code Paths

**What:** Exact insertion points in `tasks.service.js` — verified by reading the file.

```javascript
// Source: verified from tasks.service.js codebase read

// Path 1: updateStatus() — line 156
export async function updateStatus(taskId, userId, status) {
  // ... existing auth guards ...
  if (status === 'DONE') {
    await assertDodAcClear(taskId)  // ← ADD before prisma.task.update
  }
  return prisma.task.update({ where: { id: taskId }, data: { status } })
}

// Path 2: updateTask() — line 107, when body includes status
export async function updateTask(taskId, userId, data) {
  // ... existing storyPoints lock check ...
  if (data.status === 'DONE') {
    await assertDodAcClear(taskId)  // ← ADD before prisma.task.update
  }
  return prisma.task.update({ ... })
}

// Path 3: reorderTasks() — line 172, when any update sets status='DONE'
export async function reorderTasks(userId, updates) {
  // ... existing auth guards ...
  const doneUpdates = updates.filter((u) => u.status === 'DONE')
  for (const u of doneUpdates) {
    await assertDodAcClear(u.id)  // ← ADD before prisma.$transaction
  }
  await prisma.$transaction(...)
}
```

**CRITICAL:** `reorderTasks` currently wraps updates in `prisma.$transaction(updates.map(...))` — an array form. To pass `tx` to `assertDodAcClear`, switch to the callback form: `prisma.$transaction(async (tx) => { ... })`. See Pattern 3.

### Pattern 3: startSprint Transaction Refactor

**What:** Current `startSprint` in `sprints.service.js` uses a bare `prisma.sprint.update()` with no transaction. Phase 3 must wrap the sprint activation AND the DoD snapshot in a single `prisma.$transaction`.

```javascript
// Source: verified from sprints.service.js lines 87-132

// Current (Phase 2):
updated = await prisma.sprint.update({ where: { id: sprintId }, data: { status: 'ACTIVE' } })

// Phase 3 replacement:
updated = await prisma.$transaction(async (tx) => {
  const activated = await tx.sprint.update({
    where: { id: sprintId },
    data: { status: 'ACTIVE' },
  })

  // Snapshot DoD items to all sprint tasks
  const sprintTasks = await tx.task.findMany({
    where: { sprintId },
    select: { id: true },
  })
  const dodItems = await tx.dodItem.findMany({
    where: { template: { projectId: sprint.projectId } },
    select: { id: true },
  })

  if (sprintTasks.length > 0 && dodItems.length > 0) {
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
  }

  return activated
})
// NOTE: P2002 catch for duplicate active sprint is still required — wrap startSprint body
```

### Pattern 4: TaskDetail Tab Extension

**What:** `TaskDetail.jsx` has `const TABS = ['Info', 'Checklist', 'Bug', 'Tiempo', 'Labels']`. Phase 3 adds 'Criterios' and 'DoD'.
**Verified from:** `TaskDetail.jsx` line 17.

```javascript
// Source: verified from TaskDetail.jsx line 17
// New tab order per CONTEXT.md D-01, D-04 (AC and DoD adjacent)
const TABS = ['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']
```

Each new tab renders a new component: `<AcceptanceCriteria />` and `<DefinitionOfDone />`. These receive `task`, `onRefresh`, and the current user's `scrumRole` for conditional rendering.

### Pattern 5: ProjectSettingsPage Tab Addition

**What:** `ProjectSettingsPage.jsx` currently has no tab structure (just a "Miembros del proyecto" heading). Phase 3 adds a tab bar with "Miembros" and "DoD" tabs.
**Verified from:** `ProjectSettingsPage.jsx` — single section, no tab state.

```javascript
// Source: verified from ProjectSettingsPage.jsx codebase read
const SETTINGS_TABS = ['Miembros', 'DoD']
const [activeTab, setActiveTab] = useState('Miembros')
// Conditional: DoD tab only shows content for SCRUM_MASTER
// DoD template list uses useSortable from @dnd-kit/sortable (same pattern as BacklogPage.jsx)
```

### Pattern 6: Non-Optimistic DONE Drag (D-12)

**What:** `KanbanBoard.jsx` currently uses optimistic `moveTask()` before API call (line 74). Phase 3 must make drag-to-DONE non-optimistic.
**Verified from:** `KanbanBoard.jsx` lines 54-105.

```javascript
// Source: verified from KanbanBoard.jsx handleDragEnd
// Existing pattern (optimistic for all columns):
moveTask(taskId, targetStatus, projectId)  // optimistic ← MUST be conditional

// Phase 3 pattern:
if (targetStatus === 'DONE') {
  // Non-optimistic path: skip moveTask(), wait for server, show modal on 422
  // openDodModal(taskId, targetStatus, reorderUpdates) — modal submits when user confirms
} else {
  moveTask(taskId, targetStatus, projectId)  // keep optimistic for non-DONE columns
  // ... existing reorder logic
}
```

The DoD modal (Decision D-05) intercepts the DONE drag. Only when the modal is submitted does the API call fire. If the server returns 422, the modal stays open and displays the error message.

### Anti-Patterns to Avoid

- **Inline gate logic per function:** Each of the three DONE code paths implementing its own AC/DoD check. Violates CLAUDE.md constraint. Reason: inconsistent coverage means one path silently bypasses the gate.
- **FK link to DoD template on task:** Storing `dodTemplateId` on task instead of snapshotting records into `TaskDodCompletion`. Reason: retroactive template changes corrupt in-progress tasks (Pitfall 9).
- **Optimistic DONE drag:** Calling `moveTask()` before server confirms when target is DONE. Reason: confusing UX when 422 fires — card visually moves then snaps back (Pitfall 12).
- **PO approving via status dropdown:** AC approval via the general `updateTask` status field. Reason: bypasses the explicit review workflow (`submitForReview → IN_REVIEW → approve`). Status dropdown should not allow IN_REVIEW → DONE directly — `assertDodAcClear` handles this.
- **Calling assertDodAcClear outside transaction in reorderTasks:** Checking gate then opening transaction separately. Reason: race condition between check and commit. Use `prisma.$transaction(async (tx) => { ... })` callback form and pass `tx`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Ordered list drag-to-reorder | Custom drag handler | `@dnd-kit/sortable` (already installed) | Same `useSortable` pattern from BacklogPage.jsx works for DoD template list |
| Role-based conditional rendering | Manual scrumRole checks in JSX | Pattern from `ProjectSettingsPage.jsx` + `SprintPage.jsx` | `canEdit = currentMember?.scrumRole === 'PRODUCT_OWNER'` pattern already established |
| Atomic snapshot | Separate API call after sprint start | `prisma.$transaction(async (tx) => { ... })` callback form | Crash between sprint activation and snapshot would leave tasks with no DoD records |
| Multi-record creation | Loop of `prisma.taskDodCompletion.create()` | `prisma.taskDodCompletion.createMany({ data: [...], skipDuplicates: true })` | One round-trip regardless of number of tasks × DoD items |
| Spanish error messages | New message format | Existing error pattern: `new Error('...'); err.status = 422` | All existing service errors use Spanish messages — stay consistent |

---

## Common Pitfalls

### Pitfall 1 (CRITICAL): Gate Bypass via Third Code Path — reorderTasks

**What goes wrong:** `updateStatus` and `updateTask` get the gate, but `reorderTasks` is forgotten because it "just reorders." In reality, `reorderTasks` accepts `{ id, order, status }` objects and can set any status, including DONE.
**Why it happens:** `reorderTasks` feels like a drag-and-drop utility, not a status-change function. The gate is mentally associated with "status endpoints."
**How to avoid:** Read `tasks.service.js` lines 172-211. The `prisma.$transaction(updates.map(...))` loop writes `status: u.status` for every update. Must call `assertDodAcClear` for each update where `u.status === 'DONE'` before the transaction.
**Warning signs:** Tests only cover `/tasks/:id/status` — missing `/tasks/reorder` test case.

### Pitfall 2 (CRITICAL): startSprint Has No Transaction — DoD Snapshot Can Be Lost

**What goes wrong:** `sprints.service.startSprint()` (lines 115-131) currently performs a bare `prisma.sprint.update()` — not wrapped in `prisma.$transaction`. Adding a snapshot call after it is not atomic. If the server crashes after sprint activation but before snapshot creation, tasks start the sprint with no DoD records. `assertDodAcClear` would then pass immediately (no DoD items = no incomplete items).
**Why it happens:** The original Phase 2 sprint activation didn't need a transaction.
**How to avoid:** Refactor `startSprint` to use `prisma.$transaction(async (tx) => { ... })` callback form. Sprint update AND `createMany` happen inside the same transaction.
**Warning signs:** Tests for `startSprint` that don't verify `TaskDodCompletion` records were created.

### Pitfall 3 (MODERATE): firstReviewPassedAt Must Be Set Exactly Once

**What goes wrong:** `firstReviewPassedAt` is set when all AC items are first marked passed. If it is set on every approval (not just the first), re-submission after rejection and re-approval overwrites the original timestamp, corrupting Phase 5 analytics (quality pass rate counts first-time passes only).
**Why it happens:** Simple `task.update({ firstReviewPassedAt: now() })` on every approval.
**How to avoid:** Check `if (!task.firstReviewPassedAt)` before setting it. Or use `prisma.task.update({ where: { id, firstReviewPassedAt: null }, data: { firstReviewPassedAt: now() } })` — only updates if null.
**Warning signs:** Phase 5 analytics show quality pass rates above 100% or inflated.

### Pitfall 4 (MODERATE): DoD Template Has No Items — Gate Always Passes

**What goes wrong:** If a project has no DoD template (or empty template), `assertDodAcClear` finds zero `TaskDodCompletion` records with `completed: false` and passes. A task with no AC items also passes. This is actually correct behavior — no template means no gate. But it is a footgun: teams may forget to create a template and wonder why the gate isn't enforcing anything.
**Why it happens:** Empty template is valid. The gate operates on snapshotted records, not on template existence.
**How to avoid:** This is not a bug, but the client should surface a warning when a sprint starts with no DoD template configured. Display a toast in `SprintHeader.jsx` when `dodItems.length === 0`.

### Pitfall 5 (MODERATE): PO Cannot Set Status to DONE Directly

**What goes wrong:** The PO "approve" action should set `firstReviewPassedAt` and move the task's review state to "approved," but the task status change to DONE still requires all DoD items to be complete. If `approveReview` calls `updateStatus(taskId, 'DONE')` internally, it fires `assertDodAcClear` — DoD items may not yet be complete.
**How to avoid:** `approveReview` should not itself transition to DONE. It should mark the AC as approved (all items passed, `firstReviewPassedAt` set) and leave status in IN_REVIEW or return to IN_PROGRESS. The Developer then manually drags to DONE or changes status — which fires the gate. This preserves the separation: PO approves AC; Developer closes the task.

### Pitfall 6 (MINOR): Route Registration Order in app.js

**What goes wrong:** `POST /api/tasks/:taskId/acceptance` conflicts with existing `PATCH /tasks/:id` if registered incorrectly. The acceptance and dod routes use task-scoped paths and must be registered alongside existing task routes.
**How to avoid:** Follow the Phase 2 pattern in `app.js` (lines 63-70): `app.use('/api', acceptanceRoutes)` and `app.use('/api', dodRoutes)`. The routes themselves define `router.get('/tasks/:taskId/acceptance', ...)` etc.

---

## Code Examples

### Schema Migration: New Models

```prisma
// Source: CONTEXT.md §Technical Tasks item 1 + verified schema.prisma state

model AcceptanceCriteria {
  id          String   @id @default(cuid())
  taskId      String
  description String
  passed      Boolean  @default(false)
  order       Int      @default(0)
  createdAt   DateTime @default(now())

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([taskId])
}

model DodTemplate {
  id        String    @id @default(cuid())
  projectId String    @unique          // one template per project
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  project Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  items   DodItem[]
}

model DodItem {
  id         String   @id @default(cuid())
  templateId String
  text       String
  order      Int      @default(0)
  createdAt  DateTime @default(now())

  template            DodTemplate          @relation(fields: [templateId], references: [id], onDelete: Cascade)
  taskDodCompletions  TaskDodCompletion[]
}

model TaskDodCompletion {
  taskId    String
  dodItemId String
  completed Boolean  @default(false)

  task    Task    @relation(fields: [taskId], references: [id], onDelete: Cascade)
  dodItem DodItem @relation(fields: [dodItemId], references: [id], onDelete: Cascade)

  @@id([taskId, dodItemId])
}
```

Task model additions:
```prisma
// Add to existing Task model:
firstReviewPassedAt DateTime?
rejectionReason     String?

// New relations on Task:
acceptanceCriteria  AcceptanceCriteria[]
dodCompletions      TaskDodCompletion[]
```

Project model addition:
```prisma
// Add to existing Project model:
dodTemplate DodTemplate?
```

### Acceptance Module: submitForReview

```javascript
// Source: CONTEXT.md pattern + verified permissions.js guards

export async function submitForReview(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { sprint: true } })
  if (!task) { const e = new Error('Tarea no encontrada.'); e.status = 404; throw e }

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  // Only DEVELOPER can submit
  if (member.scrumRole !== 'DEVELOPER') {
    const e = new Error('Solo los desarrolladores pueden enviar tareas a revisión.'); e.status = 403; throw e
  }

  // Task must be in an active sprint (D-03)
  if (!task.sprintId || task.sprint?.status !== 'ACTIVE') {
    const e = new Error('La tarea debe estar en un sprint activo para enviarse a revisión.'); e.status = 422; throw e
  }

  if (task.status !== 'IN_PROGRESS') {
    const e = new Error('Solo se pueden enviar a revisión tareas en progreso.'); e.status = 409; throw e
  }

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: { status: 'IN_REVIEW', rejectionReason: null },
  })

  emitToProject(task.projectId, 'review:submitted', { taskId })
  return updated
}
```

### Acceptance Module: approveReview (sets firstReviewPassedAt)

```javascript
// Source: CONTEXT.md decisions + STATE.md locked decision on firstReviewPassedAt

export async function approveReview(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) { const e = new Error('Tarea no encontrada.'); e.status = 404; throw e }

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireProductOwner(member)  // PO only (permissions.js line 91)

  if (task.status !== 'IN_REVIEW') {
    const e = new Error('Solo se pueden aprobar tareas en revisión.'); e.status = 409; throw e
  }

  // Mark all AC as passed
  await prisma.acceptanceCriteria.updateMany({
    where: { taskId },
    data: { passed: true },
  })

  // Set firstReviewPassedAt only if not already set (immutable timestamp)
  const updateData = { status: 'IN_PROGRESS', rejectionReason: null }
  if (!task.firstReviewPassedAt) {
    updateData.firstReviewPassedAt = new Date()
  }

  const updated = await prisma.task.update({ where: { id: taskId }, data: updateData })

  emitToProject(task.projectId, 'acceptance:updated', { taskId })
  return updated
  // NOTE: approve moves back to IN_PROGRESS, not DONE.
  // Developer must then manually complete (drag to DONE), triggering assertDodAcClear.
}
```

### Acceptance Module: rejectReview

```javascript
// Source: CONTEXT.md D-10 + verified permissions.js

export async function rejectReview(taskId, userId, reason) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) { const e = new Error('Tarea no encontrada.'); e.status = 404; throw e }

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireProductOwner(member)

  if (task.status !== 'IN_REVIEW') {
    const e = new Error('Solo se pueden rechazar tareas en revisión.'); e.status = 409; throw e
  }

  if (!reason?.trim()) {
    const e = new Error('Se requiere una razón para rechazar la revisión.'); e.status = 422; throw e
  }

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: { status: 'IN_PROGRESS', rejectionReason: reason.trim() },
  })

  emitToProject(task.projectId, 'acceptance:updated', { taskId })
  return updated
}
```

### DoD Module: getDodForTask (read snapshotted items)

```javascript
// Source: verified schema state — TaskDodCompletion joins to DodItem for text

export async function getDodForTask(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) { const e = new Error('Tarea no encontrada.'); e.status = 404; throw e }

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)

  return prisma.taskDodCompletion.findMany({
    where: { taskId },
    include: { dodItem: { select: { text: true, order: true } } },
    orderBy: { dodItem: { order: 'asc' } },
  })
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Inline `getMember` in each service | Centralized `permissions.js` imports | Phase 1 | All Phase 3 modules import from `permissions.js` — no inline auth |
| No sprint transaction | `prisma.$transaction` in `completeSprint` | Phase 2 | `startSprint` must follow same pattern for DoD snapshot |
| Optimistic drag for all status changes | Non-optimistic for DONE (Phase 3) | Phase 3 | `KanbanBoard.jsx` handleDragEnd needs conditional path |
| No review workflow | IN_REVIEW status already in `TaskStatus` enum | Phase 2 schema | `TaskStatus.IN_REVIEW` exists in both schema.prisma and client enums.js — no new enum values needed |

**Deprecated/outdated:**
- `startSprint` bare `prisma.sprint.update()`: replaced by `prisma.$transaction(async (tx) => {...})` in Phase 3.

---

## Open Questions

1. **Does approve move to DONE or back to IN_PROGRESS?**
   - What we know: D-09 says "PO approve/reject buttons in Criterios tab." CONTEXT.md does not specify the resulting status after approval.
   - What's unclear: Should approval immediately set status=DONE (firing assertDodAcClear) or return to IN_PROGRESS so Developer can verify DoD before closing?
   - Recommendation: Return to IN_PROGRESS after approval. This preserves the separation of concerns: PO signs off on AC; Developer is responsible for verifying DoD completion and dragging to DONE. This is standard Scrum — AC approval does not equal task completion. Reflected in code examples above.

2. **assertDodAcClear location: permissions.js vs quality-gate.js?**
   - What we know: CLAUDE.md says it belongs in `server/src/lib/`. CONTEXT.md marks this as Claude's Discretion.
   - What's unclear: Whether mixing domain logic (quality gate) with auth guards (permissions) is acceptable.
   - Recommendation: New file `server/src/lib/quality-gate.js`. Reason: `permissions.js` is purely about access control; the DoD/AC gate is about business invariants. Separation makes each file's purpose clear and makes the gate separately testable.

3. **What happens if a task enters DONE before Phase 3 via existing data?**
   - What we know: Existing tasks may be in DONE status from Phase 2 work. They have no `AcceptanceCriteria` or `TaskDodCompletion` records.
   - What's unclear: Whether `assertDodAcClear` should skip tasks with zero AC/DoD records (allow DONE) or block them.
   - Recommendation: Zero records = no gate. `COUNT where passed=false` on an empty set = 0. The gate passes. This is correct: tasks created before Phase 3 have no AC/DoD requirements. Only tasks explicitly given AC items or sprint-snapshotted DoD are gated.

---

## Environment Availability

Step 2.6: SKIPPED — Phase 3 is a pure code/schema change with no new external tool dependencies. All required tools (Node.js, npm, PostgreSQL via Railway, Prisma CLI) are confirmed operational from Phase 2 completion.

---

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` — section required.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest ^4.1.4 |
| Config file | none — vitest auto-discovers `server/tests/*.test.js` via `package.json` scripts |
| Quick run command | `cd server && npm test` |
| Full suite command | `cd server && npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| QUAL-01 | AC item CRUD (create, list, delete) requires project membership | unit | `cd server && npm test -- --grep "QUAL-01"` | ❌ Wave 0 |
| QUAL-01 | AC items are task-scoped and ordered | unit | `cd server && npm test -- --grep "QUAL-01"` | ❌ Wave 0 |
| QUAL-02 | DoD template CRUD requires SCRUM_MASTER role | unit | `cd server && npm test -- --grep "QUAL-02"` | ❌ Wave 0 |
| QUAL-02 | DoD template is unique per project | unit | `cd server && npm test -- --grep "QUAL-02"` | ❌ Wave 0 |
| QUAL-03 | startSprint creates TaskDodCompletion records for all sprint tasks | unit | `cd server && npm test -- --grep "QUAL-03"` | ❌ Wave 0 |
| QUAL-03 | Template change after sprint start does not affect snapshotted records | unit | `cd server && npm test -- --grep "QUAL-03"` | ❌ Wave 0 |
| QUAL-04 | updateStatus to DONE returns 422 when AC item passed=false | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ Wave 0 |
| QUAL-04 | updateTask with status=DONE returns 422 when DoD incomplete | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ Wave 0 |
| QUAL-04 | reorderTasks to DONE column returns 422 when gate fires | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ Wave 0 |
| QUAL-04 | All three code paths share the same assertDodAcClear utility (import trace) | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ Wave 0 |
| QUAL-05 | submitForReview transitions task to IN_REVIEW | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ Wave 0 |
| QUAL-05 | submitForReview returns 422 if task not in active sprint | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ Wave 0 |
| QUAL-05 | submitForReview returns 403 for non-DEVELOPER role | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ Wave 0 |
| QUAL-06 | approveReview requires PRODUCT_OWNER role | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ Wave 0 |
| QUAL-06 | rejectReview returns task to IN_PROGRESS with reason | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ Wave 0 |
| QUAL-06 | rejectReview returns 422 when reason is blank | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ Wave 0 |
| QUAL-06 | firstReviewPassedAt is set only on first approval (not overwritten on re-approval) | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `cd server && npm test`
- **Per wave merge:** `cd server && npm test`
- **Phase gate:** Full suite green before `/gsd-verify-phase`

### Wave 0 Gaps

- [ ] `server/tests/quality-gate.test.js` — covers QUAL-04 (all three code paths calling assertDodAcClear)
- [ ] `server/tests/acceptance.test.js` — covers QUAL-01, QUAL-05, QUAL-06
- [ ] `server/tests/dod.test.js` — covers QUAL-02, QUAL-03 (snapshot logic)

*(Existing `server/tests/sprints.test.js` will need extension for QUAL-03 startSprint transaction test.)*

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | JWT already handled in Phase 1 |
| V3 Session Management | no | Refresh token rotation handled in Phase 1 |
| V4 Access Control | yes | `requireProductOwner` for AC approval; `requireScrumMaster` for DoD template CRUD |
| V5 Input Validation | yes | Zod in acceptance.controller.js and dod.controller.js (required text, max length on rejectionReason) |
| V6 Cryptography | no | No new cryptographic operations |

### Known Threat Patterns for Phase 3 Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Developer self-approving AC | Elevation of Privilege | `requireProductOwner(member)` in `acceptance.service.markPassed()` — verified guard exists in permissions.js |
| Bypass DONE gate via updateTask | Tampering | `assertDodAcClear` called when `data.status === 'DONE'` — shared utility, no inline logic |
| Bypass DONE gate via reorderTasks | Tampering | `assertDodAcClear` called for each `u.status === 'DONE'` update before transaction |
| DoD template edited during active sprint | Tampering | Snapshot pattern isolates task records — `TaskDodCompletion` records are owned by task, not template |
| Blank rejection reason (gaming workflow) | Repudiation | Zod `.min(1)` on `reason` field in controller; service also validates |
| Cross-project AC access | Information Disclosure | `requireSameCompany` + `getProjectMember` called as first actions in all acceptance and dod service functions |

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Approve review returns task to IN_PROGRESS (not DONE) | Code Examples | If approve should set DONE directly, `assertDodAcClear` must be called inside approveReview; the modal flow changes |
| A2 | assertDodAcClear lives in `quality-gate.js`, not `permissions.js` | Architecture Patterns | Zero functional impact; only file organization changes |

**Only 2 assumed claims — both are Claude's Discretion items from CONTEXT.md. All schema, codebase, and constraint findings are VERIFIED.**

---

## Sources

### Primary (HIGH confidence — verified by codebase read)

- `server/src/modules/tasks/tasks.service.js` — three DONE code paths confirmed (updateStatus line 156, updateTask line 107, reorderTasks line 172)
- `server/src/modules/sprints/sprints.service.js` — startSprint has no transaction (confirmed), TODO comment at line 129
- `server/src/lib/permissions.js` — requireProductOwner (line 91), requireScrumMaster (line 99) confirmed present
- `server/prisma/schema.prisma` — confirmed: no AcceptanceCriteria, DodTemplate, DodItem, TaskDodCompletion, firstReviewPassedAt, rejectionReason exist yet. TaskStatus.IN_REVIEW exists. Task has estimatedHours, storyPoints, committedAt, completedAt.
- `client/src/components/kanban/TaskDetail.jsx` — TABS array confirmed as `['Info', 'Checklist', 'Bug', 'Tiempo', 'Labels']` (line 17)
- `client/src/components/kanban/KanbanBoard.jsx` — optimistic moveTask at line 74 confirmed; must be made conditional for DONE
- `client/src/components/kanban/ChecklistSection.jsx` — visual pattern confirmed; AcceptanceCriteria.jsx reuses this structure
- `client/src/pages/ProjectSettingsPage.jsx` — single section (no tab structure yet) confirmed
- `client/src/pages/BacklogPage.jsx` — @dnd-kit/sortable pattern confirmed for DoD template reorder
- `client/src/constants/enums.js` — TaskStatus.IN_REVIEW confirmed present; no new enum values needed for Phase 3
- `server/src/lib/enums.js` — current state confirmed; no new enum values needed for Phase 3
- `server/src/app.js` — route registration pattern confirmed; new routes follow `app.use('/api', acceptanceRoutes)` pattern
- `.planning/config.json` — `workflow.nyquist_validation: true` confirmed

### Secondary (HIGH confidence — from project planning documents)

- `.planning/phases/03-quality-gates/03-CONTEXT.md` — all D-01 through D-12 decisions
- `CLAUDE.md` — assertDodAcClear three-code-path constraint, DoD snapshot timing, non-optimistic DONE drag
- `.planning/research/PITFALLS.md` — Pitfall 3 (quality gate bypass), Pitfall 9 (DoD template vs instance), Pitfall 12 (optimistic drag)
- `.planning/STATE.md` — locked decisions table, Quality pass rate from firstReviewPassedAt

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages confirmed in package.json; no new dependencies
- Architecture: HIGH — all integration points verified by reading actual source files
- Pitfalls: HIGH — grounded in concrete code evidence (line numbers cited)
- Schema: HIGH — current schema.prisma read; new models derived from CONTEXT.md + ROADMAP.md

**Research date:** 2026-04-18
**Valid until:** 2026-05-18 (stable stack, no fast-moving dependencies)
