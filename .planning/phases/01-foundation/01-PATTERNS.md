# Phase 1: Foundation - Pattern Map

**Mapped:** 2026-04-17
**Files analyzed:** 26 (15 new + 11 modified)
**Analogs found:** 24 / 26

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `server/src/lib/permissions.js` | utility | request-response | `server/src/modules/tasks/tasks.service.js` (lines 3-31) | role-match (extracted helpers) |
| `server/src/lib/enums.js` | config | — | `client/src/constants/enums.js` | exact (mirror pattern) |
| `server/src/modules/companies/companies.routes.js` | route | request-response | `server/src/modules/projects/projects.routes.js` | exact |
| `server/src/modules/companies/companies.controller.js` | controller | request-response | `server/src/modules/projects/projects.controller.js` | exact |
| `server/src/modules/companies/companies.service.js` | service | CRUD | `server/src/modules/projects/projects.service.js` | exact |
| `server/src/modules/teams/teams.routes.js` | route | request-response | `server/src/modules/projects/projects.routes.js` | exact |
| `server/src/modules/teams/teams.controller.js` | controller | request-response | `server/src/modules/tasks/tasks.controller.js` | exact |
| `server/src/modules/teams/teams.service.js` | service | CRUD | `server/src/modules/projects/projects.service.js` | exact |
| `client/src/stores/useCompanyStore.js` | store | request-response | `client/src/stores/useProjectStore.js` | exact |
| `client/src/api/companies.api.js` | utility | request-response | `client/src/api/projects.api.js` | exact |
| `server/tests/permissions.test.js` | test | — | none | no-analog |
| `server/tests/auth.test.js` | test | — | none | no-analog |
| `server/tests/companies.test.js` | test | — | none | no-analog |
| `server/tests/teams.test.js` | test | — | none | no-analog |
| `server/tests/tenant-isolation.test.js` | test | — | none | no-analog |
| `server/prisma/schema.prisma` (modify) | migration | — | `server/prisma/schema.prisma` (existing pattern) | exact |
| `server/src/modules/tasks/tasks.service.js` (modify) | service | CRUD | itself | exact (remove locals, add imports) |
| `server/src/modules/bugs/bugs.service.js` (modify) | service | CRUD | itself | exact |
| `server/src/modules/checklists/checklists.service.js` (modify) | service | CRUD | itself | exact |
| `server/src/modules/labels/labels.service.js` (modify) | service | CRUD | itself | exact |
| `server/src/modules/projects/projects.service.js` (modify) | service | CRUD | itself | exact |
| `server/src/modules/time-logs/time-logs.service.js` (modify) | service | CRUD | itself | exact |
| `server/src/modules/auth/auth.service.js` (modify) | service | request-response | itself | exact (refresh rotation fix) |
| `client/src/api/axios.js` (modify) | utility | request-response | itself | exact (add one line) |
| `client/src/constants/enums.js` (modify) | config | — | itself | exact (add CompanyRole) |
| `client/src/pages/ProjectsPage.jsx` (modify) | component | request-response | `client/src/stores/useProjectStore.js` | role-match |

---

## Pattern Assignments

### `server/src/lib/permissions.js` (utility, request-response)

**Analog:** `server/src/modules/tasks/tasks.service.js` lines 3-31 (local helpers to extract) + `server/src/modules/projects/projects.service.js` lines 3-39

**Imports pattern** — use this import block:
```javascript
import { prisma } from './prisma.js'
```

**Core pattern — exact local helper bodies found in all 6 service files:**

Source: `server/src/modules/tasks/tasks.service.js` lines 3-31 and `server/src/modules/projects/projects.service.js` lines 3-39.

```javascript
// These bodies are identical across all 6 files — lift them verbatim:

export async function getProjectMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
}

export function requireProjectMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

export function requireOwnerOrAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export function requireOwner(member) {
  if (!member || member.role !== 'OWNER') {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}
```

**New guards to add (same error shape pattern):**
```javascript
export function requireNotViewer(member) {
  if (!member || member.role === 'VIEWER') {
    const err = new Error('Los observadores no pueden realizar esta acción.')
    err.status = 403
    throw err
  }
}

// ASYNC — must be awaited by callers
export async function requireSameCompany(project, callerId) {
  if (!project.companyId) return  // legacy project — allow access
  const membership = await getCompanyMember(project.companyId, callerId)
  if (!membership) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

export async function getCompanyMember(companyId, userId) {
  return prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
  })
}

export function requireCompanyMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a esta empresa.')
    err.status = 403
    throw err
  }
}

export function requireCompanyAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos de administrador en esta empresa.')
    err.status = 403
    throw err
  }
}

// Phase 2 stubs — export now so Phase 2 fills body without changing callers
export function requireScrumMasterOrAbove(member) {
  throw new Error('requireScrumMasterOrAbove: not yet implemented (Phase 2)')
}

export function requireProductOwner(member) {
  throw new Error('requireProductOwner: not yet implemented (Phase 2)')
}
```

**Error shape rule:** Every error thrown in this file must follow the existing pattern: `new Error('...')` with `err.status = NNN`. This shape is consumed by the global error handler in `server/src/app.js` lines 74-83.

---

### `server/src/lib/enums.js` (config, —)

**Analog:** `client/src/constants/enums.js` (full file, lines 1-85)

**Pattern — plain JS object exports, no dependencies:**
```javascript
// Source: client/src/constants/enums.js lines 1-36 (copy style exactly)
export const TaskStatus = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
}

export const ProjectRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  VIEWER: 'VIEWER',
}

// New for Phase 1:
export const CompanyRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
}
```

**Mirror rule:** Every constant added to `server/src/lib/enums.js` must also be added to `client/src/constants/enums.js` in the same commit. Prisma schema is authoritative.

---

### `server/src/modules/companies/companies.routes.js` (route, request-response)

**Analog:** `server/src/modules/projects/projects.routes.js` (full file, lines 1-18)

**Imports pattern** (lines 1-3):
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as companiesController from './companies.controller.js'
```

**Core route pattern** (lines 5-17):
```javascript
// Source: projects.routes.js lines 5-17 — copy structure exactly
const router = Router()
router.use(authenticate)  // authenticate on all routes first

router.post('/', companiesController.createCompany)
router.get('/', companiesController.getUserCompanies)
router.get('/:companyId', companiesController.getCompany)
router.patch('/:companyId', companiesController.updateCompany)
router.delete('/:companyId', companiesController.deleteCompany)
router.post('/:companyId/members', companiesController.inviteMember)
router.delete('/:companyId/members/:userId', companiesController.removeMember)
router.get('/:companyId/members', companiesController.listMembers)
router.get('/:companyId/projects', companiesController.listProjects)

export default router
```

**Registration pattern** — add to `server/src/app.js` following line 56 (`app.use('/api/projects', projectsRoutes)`):
```javascript
import companiesRoutes from './modules/companies/companies.routes.js'
// ...
app.use('/api/companies', companiesRoutes)
```

---

### `server/src/modules/companies/companies.controller.js` (controller, request-response)

**Analog:** `server/src/modules/projects/projects.controller.js` (full file, lines 1-97)

**Imports pattern** (lines 1-2):
```javascript
import { z } from 'zod'
import * as companiesService from './companies.service.js'
```

**Validate helper pattern** (lines 21-30 of projects.controller.js — copy verbatim):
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

**Zod schema pattern** (lines 4-19 of projects.controller.js):
```javascript
// For companies, adapt from projects schema:
const createCompanySchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(100, 'Máximo 100 caracteres.'),
})
const updateCompanySchema = createCompanySchema.partial()
const inviteMemberSchema = z.object({
  email: z.string().email('Email inválido.'),
  role: z.enum(['ADMIN', 'MEMBER'], { message: 'Rol inválido.' }),
})
```

**Handler pattern** (lines 32-96 of projects.controller.js — copy shape for every handler):
```javascript
// Source: projects.controller.js lines 32-39
export async function createCompany(req, res, next) {
  try {
    const data = validate(createCompanySchema, req.body)
    const company = await companiesService.createCompany(req.user.sub, data)
    res.status(201).json(company)
  } catch (err) {
    next(err)  // always next(err) — never res.status(500) inline
  }
}
// GET → res.json(result) with no status code (defaults 200)
// DELETE → res.status(204).send()
// POST creating resource → res.status(201).json(result)
```

---

### `server/src/modules/companies/companies.service.js` (service, CRUD)

**Analog:** `server/src/modules/projects/projects.service.js` (full file, lines 1-179)

**Imports pattern**:
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getCompanyMember,
  requireCompanyMember,
  requireCompanyAdmin,
} from '../../lib/permissions.js'
```

**Create with transaction + membership pattern** (projects.service.js lines 41-62):
```javascript
// Source: projects.service.js lines 41-62
export async function createCompany(userId, data) {
  return prisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        name: data.name,
        slug: data.name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now(),
      },
    })
    await tx.companyMember.create({
      data: { companyId: company.id, userId, role: 'OWNER' },
    })
    return company
  })
}
```

**Invite member by email pattern** (projects.service.js lines 120-153 — addMember):
```javascript
// Source: projects.service.js lines 120-153 — adapt for company context
export async function inviteMember(companyId, callerId, { email, role }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)  // only ADMIN/OWNER can invite

  const targetUser = await prisma.user.findUnique({ where: { email } })
  if (!targetUser) {
    const err = new Error('Usuario no encontrado.')
    err.status = 404
    throw err
  }

  try {
    return await prisma.companyMember.create({
      data: { companyId, userId: targetUser.id, role },
      include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
    })
  } catch (e) {
    if (e.code === 'P2002') {
      const err = new Error('El usuario ya es miembro de esta empresa.')
      err.status = 409
      throw err
    }
    throw e
  }
}
```

**Guard pattern at service function start** (all service files):
```javascript
// Source: projects.service.js lines 101-107 — copy for every write function
export async function updateCompany(companyId, userId, data) {
  const caller = await getCompanyMember(companyId, userId)
  requireCompanyAdmin(caller)  // guard is FIRST action
  return prisma.company.update({ where: { id: companyId }, data })
}
```

**P2002 (duplicate) error handling** (projects.service.js lines 145-150):
```javascript
// Source: projects.service.js lines 145-150 — copy this catch block shape
} catch (e) {
  if (e.code === 'P2002') {
    const err = new Error('El usuario ya es miembro de esta empresa.')
    err.status = 409
    throw err
  }
  throw e
}
```

---

### `server/src/modules/teams/teams.routes.js` (route, request-response)

**Analog:** `server/src/modules/projects/projects.routes.js` (full file, lines 1-18)

**Pattern** — identical structure, nested under companies or standalone:
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as teamsController from './teams.controller.js'

const router = Router()
router.use(authenticate)

router.post('/', teamsController.createTeam)
router.get('/', teamsController.getTeams)
router.get('/:teamId', teamsController.getTeam)
router.patch('/:teamId', teamsController.updateTeam)
router.delete('/:teamId', teamsController.deleteTeam)
router.post('/:teamId/members', teamsController.addTeamMember)
router.delete('/:teamId/members/:userId', teamsController.removeTeamMember)
router.post('/:teamId/projects', teamsController.assignToProject)

export default router
```

**Registration** in `server/src/app.js`:
```javascript
// Teams are scoped to companies — register under companies prefix or standalone
app.use('/api/teams', teamsRoutes)
```

---

### `server/src/modules/teams/teams.controller.js` (controller, request-response)

**Analog:** `server/src/modules/tasks/tasks.controller.js` (full file, lines 1-129)

**Pattern** — identical to companies.controller.js. Copy validate(), Zod schemas, and handler shape from `server/src/modules/projects/projects.controller.js`.

**Key schemas for teams:**
```javascript
const createTeamSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(100),
  companyId: z.string(),
})
const addTeamMemberSchema = z.object({
  userId: z.string(),
})
const assignToProjectSchema = z.object({
  projectId: z.string(),
})
```

---

### `server/src/modules/teams/teams.service.js` (service, CRUD)

**Analog:** `server/src/modules/projects/projects.service.js` (full file, lines 1-179)

**Imports pattern:**
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getCompanyMember,
  requireCompanyMember,
  requireCompanyAdmin,
} from '../../lib/permissions.js'
```

**Guard at service function start** — same pattern as companies.service.js. Every write function calls `getCompanyMember` + `requireCompanyAdmin` as its first two lines.

**Team-to-project assignment with auto-ProjectMember creation:**
```javascript
// Pattern: projects.service.js lines 41-62 ($transaction with membership creation)
export async function assignToProject(teamId, callerId, { projectId }) {
  // Load team to get companyId
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  const caller = await getCompanyMember(team.companyId, callerId)
  requireCompanyAdmin(caller)

  return prisma.$transaction(async (tx) => {
    // Create TeamProject join
    await tx.teamProject.create({ data: { teamId, projectId } })

    // Auto-create ProjectMember rows for all team members (role: MEMBER)
    const teamMembers = await tx.teamMember.findMany({ where: { teamId } })
    await Promise.all(
      teamMembers.map((tm) =>
        tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId: tm.userId } },
          create: { projectId, userId: tm.userId, role: 'MEMBER' },
          update: {},  // no-op if already a member
        })
      )
    )
  })
}
```

---

### `client/src/stores/useCompanyStore.js` (store, request-response)

**Analog:** `client/src/stores/useProjectStore.js` (full file, lines 1-27)

**Pattern** — copy useProjectStore.js structure exactly, replace "project" with "company":

```javascript
// Source: client/src/stores/useProjectStore.js lines 1-27
import { create } from 'zustand'

const useCompanyStore = create((set) => ({
  companies: [],
  currentCompany: null,

  setCompanies: (companies) => set({ companies }),

  setCurrentCompany: (company) => set({ currentCompany: company }),

  addCompany: (company) => set((s) => ({ companies: [company, ...s.companies] })),

  updateCompany: (id, data) =>
    set((s) => ({
      companies: s.companies.map((c) => (c.id === id ? { ...c, ...data } : c)),
      currentCompany:
        s.currentCompany?.id === id ? { ...s.currentCompany, ...data } : s.currentCompany,
    })),

  removeCompany: (id) =>
    set((s) => ({
      companies: s.companies.filter((c) => c.id !== id),
      currentCompany: s.currentCompany?.id === id ? null : s.currentCompany,
    })),
}))

export default useCompanyStore
```

---

### `client/src/api/companies.api.js` (utility, request-response)

**Analog:** `client/src/api/projects.api.js` (full file, lines 1-17)

**Pattern** — one-liner functions using the shared `api` axios instance:

```javascript
// Source: client/src/api/projects.api.js lines 1-17
import api from './axios.js'

export const getCompanies = () => api.get('/companies').then((r) => r.data)

export const getCompany = (id) => api.get(`/companies/${id}`).then((r) => r.data)

export const createCompany = (data) => api.post('/companies', data).then((r) => r.data)

export const updateCompany = (id, data) => api.patch(`/companies/${id}`, data).then((r) => r.data)

export const deleteCompany = (id) => api.delete(`/companies/${id}`)

export const inviteMember = (id, data) =>
  api.post(`/companies/${id}/members`, data).then((r) => r.data)

export const removeMember = (id, userId) =>
  api.delete(`/companies/${id}/members/${userId}`)

export const listMembers = (id) => api.get(`/companies/${id}/members`).then((r) => r.data)

export const listProjects = (id) => api.get(`/companies/${id}/projects`).then((r) => r.data)
```

---

## Modifications — Pattern Assignments

### Modifying `server/src/modules/tasks/tasks.service.js` (INFR-01 + INFR-03)

**What changes:** Remove local helper definitions (lines 3-31), add import block, add `requireNotViewer` calls to 6 write mutations.

**Remove** lines 3-31 (the four local function definitions).

**Add imports** after line 1:
```javascript
// Source: projects.service.js addMember pattern — import from lib
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireNotViewer,
} from '../../lib/permissions.js'
```

**Rename calls** throughout the file:
- `getMember(` → `getProjectMember(`
- `requireMember(` → `requireProjectMember(`

**Add `requireNotViewer` to 6 functions** — immediately after `requireProjectMember(member)`:

| Function | Line (approx) | Pattern |
|---|---|---|
| `createTask` | after `requireProjectMember(member)` | add `requireNotViewer(member)` |
| `updateTask` | after `requireProjectMember(member)` | add `requireNotViewer(member)` |
| `updateStatus` | after `requireProjectMember(member)` | add `requireNotViewer(member)` |
| `reorderTasks` | after `requireProjectMember(member)` inside for-loop | add `requireNotViewer(member)` |
| `addLabel` | after `requireProjectMember(member)` | add `requireNotViewer(member)` |
| `removeLabel` | after `requireProjectMember(member)` | add `requireNotViewer(member)` |

```javascript
// Pattern for every write mutation — source: tasks.service.js lines 65-66
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
requireNotViewer(member)   // ADD THIS LINE on all 6 write mutations
```

---

### Modifying `server/src/modules/bugs/bugs.service.js` (INFR-01 + INFR-03)

**What changes:** Same as tasks.service.js. Remove lines 3-27 (local helpers). Add import. Rename calls. Add `requireNotViewer`.

**Write mutations needing `requireNotViewer`:** `createBug` (via getTaskAndValidateMember), `updateBug`, `deleteBug`.

**Note:** `getTaskAndValidateMember` is a local composite — keep it in the file but update it to call `getProjectMember`/`requireProjectMember` from the import:

```javascript
// After refactor — getTaskAndValidateMember stays local, uses imported helpers:
async function getTaskAndValidateMember(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) {
    const err = new Error('Tarea no encontrada.')
    err.status = 404
    throw err
  }
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  return { task, member }  // return member so caller can call requireNotViewer
}
```

Then in write mutations:
```javascript
export async function createBug(taskId, userId, data) {
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)
  // ...rest unchanged
}
```

---

### Modifying `server/src/modules/checklists/checklists.service.js` (INFR-01 + INFR-03)

**Identical pattern to bugs.service.js.** Same composite helper, same approach.

**Write mutations needing `requireNotViewer`:** `createItem`, `updateItem`, `deleteItem`, `reorderItems`.

---

### Modifying `server/src/modules/labels/labels.service.js` (INFR-01 + INFR-03)

**Simpler than bugs/checklists** — no composite helper. Direct getMember calls only.

**Remove** lines 3-23. **Add** import block. **Rename** calls.

**Write mutation needing `requireNotViewer`:** Only `createLabel` (lines 31-34). `updateLabel` and `deleteLabel` already call `requireOwnerOrAdmin` which implicitly blocks VIEWERs.

```javascript
// Source: labels.service.js lines 31-34 — after refactor:
export async function createLabel(projectId, userId, data) {
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)   // ADD
  return prisma.label.create({ data: { ...data, projectId } })
}
```

---

### Modifying `server/src/modules/projects/projects.service.js` (INFR-01)

**Remove** lines 3-39. **Add** import block including `requireOwner`.

```javascript
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireOwner,
} from '../../lib/permissions.js'
```

**No `requireNotViewer` needed** — all write mutations in projects.service.js already use `requireOwnerOrAdmin` or `requireOwner`, which implicitly block VIEWERs.

**Rename calls** throughout: `getMember(` → `getProjectMember(`, `requireMember(` → `requireProjectMember(`.

---

### Modifying `server/src/modules/time-logs/time-logs.service.js` (INFR-01 + INFR-03 + stopTimer fix)

**Remove** lines 3-27. **Add** import block. **Update** composite helper (same pattern as bugs).

**Write mutations needing `requireNotViewer`:** `startTimer`, `updateLog`, `deleteLog`.

**Special fix for `stopTimer`** (currently has no member check at all — source: time-logs.service.js lines 61-90):
```javascript
// Source: time-logs.service.js lines 61-90 — add member lookup + requireNotViewer:
export async function stopTimer(logId, userId) {
  const log = await prisma.timeLog.findUnique({
    where: { id: logId },
    include: { task: true },
  })
  if (!log) {
    const err = new Error('TimeLog no encontrado.')
    err.status = 404
    throw err
  }
  // ADD: member check before userId check
  const member = await getProjectMember(log.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  if (log.userId !== userId) {
    const err = new Error('No puedes detener el timer de otro usuario.')
    err.status = 403
    throw err
  }
  // ...rest unchanged
}
```

---

### Modifying `server/src/modules/auth/auth.service.js` (INFR-04)

**Analog:** itself — `server/src/modules/auth/auth.service.js` lines 87-110 (current refresh function)

**What changes:** The `refresh()` function (lines 87-110) must wrap everything in `prisma.$transaction`, delete the consumed token, and issue a new refresh token. The helper `refreshTokenExpiresAt()` (lines 18-21) must be updated.

**Current `refreshTokenExpiresAt`** (lines 18-21) — hardcoded, must change:
```javascript
// BEFORE (lines 18-21):
function refreshTokenExpiresAt() {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}
```

**After fix:**
```javascript
// AFTER — use env var (ms package or inline math):
function refreshTokenExpiresAt() {
  // Fallback if ms package unavailable: parse 'Nd' manually
  const raw = env.JWT_REFRESH_EXPIRES_IN  // e.g. "7d"
  const match = /^(\d+)([smhd])$/.exec(raw)
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const n = parseInt(match[1], 10)
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]]
  return new Date(Date.now() + n * unit)
}
```

**Current `refresh()` function** (lines 87-110) — add transaction:
```javascript
// Source: auth.service.js lines 87-110 (current) — wrap in transaction, add delete + new token:
export async function refresh({ refreshToken }) {
  let payload
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET)
  } catch {
    const err = new Error('Refresh token inválido o expirado.')
    err.status = 401
    throw err
  }

  const result = await prisma.$transaction(async (tx) => {
    const stored = await tx.refreshToken.findUnique({ where: { token: refreshToken } })
    if (!stored || stored.expiresAt < new Date()) {
      const err = new Error('Refresh token inválido o expirado.')
      err.status = 401
      throw err
    }

    // Delete consumed token (replay protection)
    await tx.refreshToken.delete({ where: { token: refreshToken } })

    const tokenPayload = { sub: payload.sub, role: payload.role }
    const newAccessToken = generateAccessToken(tokenPayload)
    const newRefreshToken = generateRefreshToken(tokenPayload)

    await tx.refreshToken.create({
      data: { token: newRefreshToken, userId: payload.sub, expiresAt: refreshTokenExpiresAt() },
    })

    return { accessToken: newAccessToken, refreshToken: newRefreshToken }
  })

  return result
}
```

**Controller response shape update:** The auth controller that calls `refresh()` must now serialize both `accessToken` and `refreshToken` in the response. Check `server/src/modules/auth/auth.controller.js` — the handler returning `{ accessToken }` must change to return the full result object.

---

### Modifying `client/src/api/axios.js` (INFR-04 client side)

**Analog:** itself — `client/src/api/axios.js` lines 60-70

**Single line addition** at line 66 (after `localStorage.setItem('accessToken', data.accessToken)`):

```javascript
// Source: client/src/api/axios.js lines 62-70 — add one line:
const { data } = await axios.post(
  `${import.meta.env.VITE_API_URL}/auth/refresh`,
  { refreshToken }
)
localStorage.setItem('accessToken', data.accessToken)
localStorage.setItem('refreshToken', data.refreshToken)  // ADD THIS LINE
api.defaults.headers.Authorization = `Bearer ${data.accessToken}`
processQueue(null, data.accessToken)
```

---

### Modifying `client/src/constants/enums.js` (add CompanyRole)

**Analog:** itself — `client/src/constants/enums.js` lines 30-35 (ProjectRole block)

**Add after the `ProjectRole` block** (after line 35):
```javascript
// Source: client/src/constants/enums.js lines 30-35 — copy pattern:
export const CompanyRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
}
```

---

### Modifying `server/prisma/schema.prisma` (INFR-02 indexes + TENT models)

**Analog:** itself — `server/prisma/schema.prisma` existing model patterns

**Index additions to existing models** — follow `@@unique` pattern already in ProjectMember (line 117):
```prisma
// Source: schema.prisma line 117 (@@unique example) — copy indentation style
model Task {
  // ...all existing fields unchanged...
  @@index([projectId, status])
}

model TimeLog {
  // ...all existing fields unchanged...
  @@index([taskId])
}

model ProjectMember {
  // ...all existing fields unchanged...
  @@unique([projectId, userId])   // already exists at line 117
  @@index([userId])               // ADD
}
```

**New enum** — follow existing enum pattern (schema.prisma lines 52-57):
```prisma
// Source: schema.prisma lines 52-57 (ProjectRole enum) — copy style:
enum CompanyRole {
  OWNER
  ADMIN
  MEMBER
}
```

**New models** — follow ProjectMember pattern (lines 107-118) for CompanyMember; follow Project pattern (lines 89-105) for Company:
```prisma
model Company {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  members  CompanyMember[]
  projects Project[]
  teams    Team[]
}

model CompanyMember {
  id        String      @id @default(cuid())
  companyId String
  userId    String
  role      CompanyRole @default(MEMBER)
  joinedAt  DateTime    @default(now())

  company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([companyId, userId])
  @@index([userId])
}

model Team {
  id        String   @id @default(cuid())
  name      String
  companyId String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  company  Company       @relation(fields: [companyId], references: [id], onDelete: Cascade)
  members  TeamMember[]
  projects TeamProject[]
}

model TeamMember {
  teamId String
  userId String

  team Team @relation(fields: [teamId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([teamId, userId])
}

model TeamProject {
  teamId    String
  projectId String

  team    Team    @relation(fields: [teamId], references: [id], onDelete: Cascade)
  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@id([teamId, projectId])
}
```

**Project model extension** — add after existing `labels Label[]` relation:
```prisma
// Add to Project model:
companyId String?
company   Company?      @relation(fields: [companyId], references: [id])
teams     TeamProject[]

@@index([companyId])
```

**User model extension** — add after existing `projectMembers ProjectMember[]`:
```prisma
// Add to User model:
companyMembers CompanyMember[]
teamMembers    TeamMember[]
```

---

## Shared Patterns

### Authentication (applies to all new routes)

**Source:** `server/src/modules/projects/projects.routes.js` line 7
```javascript
router.use(authenticate)
```
Apply to: `companies.routes.js` and `teams.routes.js` — every router must call `router.use(authenticate)` before any route handler is registered.

### Error Shape (applies to all new service files)

**Source:** `server/src/modules/tasks/tasks.service.js` lines 9-15
```javascript
// Copy this pattern for every thrown error in service files:
const err = new Error('Tarea no encontrada.')
err.status = 404   // HTTP status code — consumed by global error handler in app.js
throw err
```
Apply to: `companies.service.js`, `teams.service.js`, `permissions.js`. Never use `throw new Error('msg')` alone without setting `err.status`.

### Controller try/catch (applies to all new controller handlers)

**Source:** `server/src/modules/projects/projects.controller.js` lines 32-39
```javascript
export async function handlerName(req, res, next) {
  try {
    // ...
  } catch (err) {
    next(err)  // always delegate to global error handler
  }
}
```
Apply to: every handler in `companies.controller.js` and `teams.controller.js`.

### Prisma P2002 duplicate handling (applies to create-member operations)

**Source:** `server/src/modules/projects/projects.service.js` lines 145-150
```javascript
} catch (e) {
  if (e.code === 'P2002') {
    const err = new Error('El usuario ya es miembro.')
    err.status = 409
    throw err
  }
  throw e
}
```
Apply to: `companies.service.inviteMember`, `teams.service.addTeamMember`.

### Guard ordering in service functions (applies to all service write operations)

**Source:** `server/src/modules/tasks/tasks.service.js` lines 65-66
```javascript
// Guard calls are ALWAYS first — before any business logic:
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
requireNotViewer(member)   // immediately after requireProjectMember on write mutations
// business logic follows...
```
Apply to: all write mutations in all new and modified service files.

### Zustand store create shape (applies to all new client stores)

**Source:** `client/src/stores/useProjectStore.js` lines 3-25
```javascript
const useXxxStore = create((set) => ({
  items: [],
  currentItem: null,
  setItems: (items) => set({ items }),
  setCurrentItem: (item) => set({ currentItem: item }),
  addItem: (item) => set((s) => ({ items: [item, ...s.items] })),
  updateItem: (id, data) => set((s) => ({ items: s.items.map(i => i.id === id ? {...i,...data} : i) })),
  removeItem: (id) => set((s) => ({ items: s.items.filter(i => i.id !== id) })),
}))
export default useXxxStore
```
Apply to: `useCompanyStore.js`.

### API function shape (applies to all new client API files)

**Source:** `client/src/api/projects.api.js` lines 1-17
```javascript
import api from './axios.js'
export const getXxx = () => api.get('/xxx').then((r) => r.data)
export const createXxx = (data) => api.post('/xxx', data).then((r) => r.data)
// DELETE returns no body — no .then((r) => r.data)
export const deleteXxx = (id) => api.delete(`/xxx/${id}`)
```
Apply to: `companies.api.js`.

---

## No Analog Found

Files with no close match — executor must write from scratch using RESEARCH.md patterns:

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `server/tests/permissions.test.js` | test | — | No tests exist in codebase; no test framework installed; Wave 0 must install vitest |
| `server/tests/auth.test.js` | test | — | Same — no tests exist |
| `server/tests/companies.test.js` | test | — | Same — no tests exist |
| `server/tests/teams.test.js` | test | — | Same — no tests exist |
| `server/tests/tenant-isolation.test.js` | test | — | Same — no tests exist |

**For test files:** Use vitest (install as devDependency). Pattern should follow vitest's `describe`/`it`/`expect` API. Each test file should mock `prisma` using `vi.mock('../../lib/prisma.js')` or use a separate test database. No in-project test example exists to copy from.

---

## Metadata

**Analog search scope:** `server/src/modules/`, `server/src/lib/`, `client/src/stores/`, `client/src/api/`, `client/src/constants/`, `server/prisma/`
**Files scanned:** 18 source files read directly
**Pattern extraction date:** 2026-04-17

**Key observations:**
- All 6 existing service files are structurally identical — the permissions refactor is purely mechanical
- The projects module (routes + controller + service) is the canonical template for all new modules
- The validate() helper in every controller is copy-pasted — keep this pattern in new controllers
- `prisma.$transaction` is already used in projects.service.createProject — use this as the template for any multi-model write
- The `onDelete: Cascade` pattern on all FK relations is consistent across the schema — follow it for all new join tables
