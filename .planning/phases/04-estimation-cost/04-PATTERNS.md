# Phase 4: Estimation & Cost — Pattern Map

**Mapped:** 2026-04-20
**Files analyzed:** 12 new/modified files
**Analogs found:** 12 / 12

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `server/prisma/schema.prisma` | model/migration | CRUD | existing `CompanyMember` model block (lines 331-343) | exact |
| `server/src/modules/cost/cost.routes.js` | route | request-response | `server/src/modules/sprints/sprints.routes.js` | exact |
| `server/src/modules/cost/cost.controller.js` | controller | request-response | `server/src/modules/sprints/sprints.controller.js` | exact |
| `server/src/modules/cost/cost.service.js` | service | CRUD + transform | `server/src/modules/time-logs/time-logs.service.js` + `getTotalTime` aggregate | exact |
| `server/src/modules/companies/companies.service.js` (extend) | service | CRUD | itself — add `updateMemberRate` following `removeMember` pattern (lines 79-96) | exact |
| `server/src/modules/companies/companies.controller.js` (extend) | controller | request-response | itself — add `updateMemberRate` following `removeMember` pattern (lines 69-74) | exact |
| `server/src/modules/companies/companies.routes.js` (extend) | route | request-response | itself — add PATCH line following DELETE pattern (line 14) | exact |
| `server/src/app.js` (extend) | config | request-response | itself — Phase 3 route registration block (lines 74-76) | exact |
| `client/src/api/cost.api.js` | utility | request-response | `client/src/api/sprints.api.js` | exact |
| `client/src/stores/useCostStore.js` | store | request-response | `client/src/stores/useBacklogStore.js` | exact |
| `client/src/pages/CostPage.jsx` | component | request-response | `client/src/pages/TimePage.jsx` (data-table page) | role-match |
| `server/tests/cost.test.js` | test | — | `server/tests/backlog.test.js` + `server/tests/sprints.test.js` | exact |

---

## Pattern Assignments

### `server/prisma/schema.prisma` (migration — add fields to CompanyMember)

**Analog:** `server/prisma/schema.prisma` lines 331-343 (existing `CompanyMember` model)

**NOTE:** `Task.estimatedHours Float?` already exists at line 180 — NO migration needed for Task.
Only `CompanyMember` needs new fields. `estimatedHours` is already wired in `TaskDetail.jsx` (lines 227-238).

**Existing CompanyMember block to extend** (lines 331-343):
```prisma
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
```

**Fields to add** (insert before `company` relation line):
```prisma
  hourlyRate Decimal?  @db.Decimal(10, 2)
  currency   String?   @default("USD")
```

**Migration command pattern** (copy from Phase 2/3 precedent):
```bash
npx prisma migrate dev --name add_hourly_rate_to_company_member
```

---

### `server/src/modules/cost/cost.routes.js` (route, request-response)

**Analog:** `server/src/modules/sprints/sprints.routes.js` (lines 1-17)

**Imports pattern** (lines 1-4):
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as sprintsController from './sprints.controller.js'
```

**Full routes pattern** (lines 1-17) — copy structure, change controller import and route:
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as costController from './cost.controller.js'

const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/cost', costController.getCostBreakdown)

export default router
```

**Route registration in `server/src/app.js`** (insert after Phase 3 block at line 76):
```javascript
// ─── Phase 4 routes (Estimation & Cost) ──────────────────────────────────────
import costRoutes from './modules/cost/cost.routes.js'
// ...
app.use('/api', costRoutes)
```

---

### `server/src/modules/cost/cost.controller.js` (controller, request-response)

**Analog:** `server/src/modules/sprints/sprints.controller.js` (lines 1-88)

**Imports + validate helper pattern** (lines 1-22 of sprints.controller.js):
```javascript
import { z } from 'zod'
import * as sprintsService from './sprints.service.js'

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

**Query param validation schema** (new for cost — no body, only query params):
```javascript
import { z } from 'zod'
import * as costService from './cost.service.js'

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

const getCostQuerySchema = z.object({
  sprintId: z.string().optional(),
})

export async function getCostBreakdown(req, res, next) {
  try {
    const query = validate(getCostQuerySchema, req.query)
    const result = await costService.getCostBreakdown(
      req.params.projectId,
      query.sprintId ?? null,
      req.user.sub
    )
    res.json(result)
  } catch (err) {
    next(err)
  }
}
```

**Handler pattern** (lines 24-31 of sprints.controller.js — every handler uses try/catch/next):
```javascript
export async function getSprints(req, res, next) {
  try {
    const result = await sprintsService.getSprints(req.params.projectId, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}
```

---

### `server/src/modules/cost/cost.service.js` (service, CRUD + transform)

**Analog:** `server/src/modules/time-logs/time-logs.service.js` — specifically `getTotalTime` (lines 154-161) for the aggregate pattern, and `getProjectTimeLogs` (lines 163-178) for the project-scoped guard sequence.

**Imports pattern** (lines 1-8 of time-logs.service.js):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'
```

**Cost service imports** (add `requireScrumMasterOrAbove` — not needed; scrumRole checked manually for strip logic):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireSameCompany,
} from '../../lib/permissions.js'
```

**Guard sequence pattern** (lines 163-169 of time-logs.service.js — project-scoped service entry):
```javascript
export async function getProjectTimeLogs(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  // ... service logic
}
```

**Aggregate pattern** (lines 154-161 of time-logs.service.js — the base pattern cost extends to groupBy):
```javascript
export async function getTotalTime(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  const result = await prisma.timeLog.aggregate({
    where: { taskId, durationMinutes: { not: null } },
    _sum: { durationMinutes: true },
  })
  return { totalMinutes: result._sum.durationMinutes ?? 0 }
}
```

**Full cost service — getCostBreakdown** (extends aggregate to groupBy):
```javascript
function stripCostFields(breakdown) {
  return breakdown.map(({ hourlyRate, estimatedCost, actualCost, ...rest }) => rest)
}

export async function getCostBreakdown(projectId, sprintId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  // Actual hours per developer (groupBy extends getTotalTime pattern)
  const actualRaw = await prisma.timeLog.groupBy({
    by: ['userId'],
    where: {
      task: {
        projectId,
        ...(sprintId ? { sprintId } : {}),
      },
      durationMinutes: { not: null },
    },
    _sum: { durationMinutes: true },
  })
  const actualMap = Object.fromEntries(
    actualRaw.map((r) => [r.userId, (r._sum.durationMinutes ?? 0) / 60])
  )

  // Estimated hours per developer
  const estimatedRaw = await prisma.task.groupBy({
    by: ['assigneeId'],
    where: {
      projectId,
      ...(sprintId ? { sprintId } : {}),
      assigneeId: { not: null },
      estimatedHours: { not: null },
    },
    _sum: { estimatedHours: true },
  })
  const estimatedMap = Object.fromEntries(
    estimatedRaw.map((r) => [r.assigneeId, r._sum.estimatedHours ?? 0])
  )

  // Developers in this project (for rate and name lookup)
  const projectMembers = await prisma.projectMember.findMany({
    where: { projectId },
    include: { user: { select: { id: true, name: true } } },
  })
  const developerIds = projectMembers.map((pm) => pm.userId)

  // Hourly rates — filter to project members only (cross-company guard)
  const companyMembers = await prisma.companyMember.findMany({
    where: { companyId: project.companyId, userId: { in: developerIds } },
  })
  const rateMap = Object.fromEntries(
    companyMembers.map((cm) => [
      cm.userId,
      { rate: cm.hourlyRate, currency: cm.currency ?? 'USD' },
    ])
  )

  // Application-layer multiply (Prisma cannot cross-table SUM × JOIN in one query)
  // NOTE: always call Number(hourlyRate) — Prisma returns Prisma.Decimal, not a JS number
  const breakdown = projectMembers.map((pm) => {
    const rateNum = rateMap[pm.userId]?.rate ? Number(rateMap[pm.userId].rate) : 0
    const currency = rateMap[pm.userId]?.currency ?? 'USD'
    const estimatedHours = estimatedMap[pm.userId] ?? 0
    const actualHours = actualMap[pm.userId] ?? 0
    return {
      developerId: pm.userId,
      name: pm.user.name,
      estimatedHours,
      actualHours,
      hourlyRate: rateNum,
      currency,
      estimatedCost: estimatedHours * rateNum,
      actualCost: actualHours * rateNum,
    }
  })

  // COST-06: strip cost fields server-side for DEVELOPER role
  if (member.scrumRole === 'DEVELOPER') {
    return stripCostFields(breakdown)
  }
  return breakdown
}
```

**CRITICAL PITFALL — Prisma Decimal:** `hourlyRate` from Prisma is a `Prisma.Decimal` object, not a JS number. Always convert: `Number(cm.hourlyRate)`. Silent NaN otherwise.

---

### `server/src/modules/companies/companies.service.js` (extend — add updateMemberRate)

**Analog:** itself — `removeMember` pattern (lines 79-96) is the closest pattern for a mutation with `getCompanyMember` + `requireCompanyAdmin` guard + target validation + Prisma update.

**Guard + target validation pattern** (lines 79-96):
```javascript
export async function removeMember(companyId, callerId, targetUserId) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  if (target.role === 'OWNER') {
    const err = new Error('No puedes eliminar al propietario de la empresa.')
    err.status = 400
    throw err
  }
  await prisma.companyMember.delete({
    where: { companyId_userId: { companyId, userId: targetUserId } },
  })
}
```

**New `updateMemberRate` function** (add after `listProjects`, line 112):
```javascript
export async function updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  return prisma.companyMember.update({
    where: { companyId_userId: { companyId, userId: targetUserId } },
    data: { hourlyRate: hourlyRate ?? null, currency: currency ?? 'USD' },
    include: { user: { select: { id: true, name: true, email: true } } },
  })
}
```

**CompanyMember compound unique key pattern** (line 94 — used for the `where` clause):
```javascript
where: { companyId_userId: { companyId, userId: targetUserId } },
```

---

### `server/src/modules/companies/companies.controller.js` (extend — add updateMemberRate handler)

**Analog:** itself — `removeMember` handler (lines 69-74) — simplest controller handler (no body for DELETE, but `updateMemberRate` needs body validation like `inviteMember`).

**Body validation + handler pattern** (lines 61-66 `inviteMember`):
```javascript
export async function inviteMember(req, res, next) {
  try {
    const data = validate(inviteMemberSchema, req.body)
    const member = await companiesService.inviteMember(req.params.companyId, req.user.sub, data)
    res.status(201).json(member)
  } catch (err) { next(err) }
}
```

**Zod schema pattern** (lines 15-22 — copy style for rate schema):
```javascript
const updateMemberRateSchema = z.object({
  hourlyRate: z.number().min(0).max(99999).nullable().optional(),
  currency: z.string().length(3).optional(),  // ISO 4217: "USD", "EUR", etc.
})
```

**New `updateMemberRate` controller handler**:
```javascript
export async function updateMemberRate(req, res, next) {
  try {
    const data = validate(updateMemberRateSchema, req.body)
    const member = await companiesService.updateMemberRate(
      req.params.companyId,
      req.user.sub,
      req.params.userId,
      data
    )
    res.json(member)
  } catch (err) { next(err) }
}
```

---

### `server/src/modules/companies/companies.routes.js` (extend — add PATCH rate route)

**Analog:** itself — line 14 (`router.delete('/:companyId/members/:userId', ...)`).

**Existing route pattern** (lines 1-18):
```javascript
router.delete('/:companyId/members/:userId', companiesController.removeMember)
```

**New line to add** (insert after the DELETE members line):
```javascript
router.patch('/:companyId/members/:userId/rate', companiesController.updateMemberRate)
```

---

### `server/src/app.js` (extend — register cost routes)

**Analog:** itself — Phase 3 route registration block (lines 73-76).

**Phase 3 registration pattern** (lines 73-76):
```javascript
// ─── Phase 3 routes (Quality Gates) ──────────────────────────────────────────
app.use('/api', acceptanceRoutes)
app.use('/api', dodRoutes)
```

**Phase 4 block to add** (insert after Phase 3 block):
```javascript
// ─── Phase 4 routes (Estimation & Cost) ──────────────────────────────────────
import costRoutes from './modules/cost/cost.routes.js'
// ...
app.use('/api', costRoutes)
```

**Import to add at top** (lines 7-19 pattern — add alongside other module imports):
```javascript
import costRoutes from './modules/cost/cost.routes.js'
```

---

### `client/src/api/cost.api.js` (utility, request-response)

**Analog:** `client/src/api/sprints.api.js` (lines 1-26) — simplest API file; and `client/src/api/companies.api.js` (lines 1-24) for the rate endpoint call.

**Base axios import pattern** (line 1 of sprints.api.js):
```javascript
import api from './axios.js'
```

**Simple GET with query params** (sprints.api.js lines 3-5):
```javascript
export const getSprints = (projectId) =>
  api.get(`/projects/${projectId}/sprints`).then((r) => r.data)
```

**PATCH pattern** (companies.api.js lines 9-11):
```javascript
export const updateCompany = (id, data) =>
  api.patch(`/companies/${id}`, data).then((r) => r.data)
```

**Full cost.api.js**:
```javascript
import api from './axios.js'

export const getCostBreakdown = (projectId, sprintId = null) => {
  const params = sprintId ? { sprintId } : {}
  return api.get(`/projects/${projectId}/cost`, { params }).then((r) => r.data)
}

export const updateMemberRate = (companyId, userId, data) =>
  api.patch(`/companies/${companyId}/members/${userId}/rate`, data).then((r) => r.data)
```

---

### `client/src/stores/useCostStore.js` (store, request-response)

**Analog:** `client/src/stores/useBacklogStore.js` (lines 1-41) — simplest read + fetch store; does not need optimistic update since cost data is computed server-side.

**Zustand store structure** (lines 1-10 of useBacklogStore.js):
```javascript
import { create } from 'zustand'
import * as backlogApi from '../api/backlog.api.js'

const useBacklogStore = create((set, get) => ({
  tasksByProject: {},

  fetchBacklog: async (projectId) => {
    const tasks = await backlogApi.getBacklog(projectId)
    set((s) => ({ tasksByProject: { ...s.tasksByProject, [projectId]: tasks } }))
    return tasks
  },
```

**Full useCostStore.js** (simpler than backlog — no optimistic mutations):
```javascript
import { create } from 'zustand'
import * as costApi from '../api/cost.api.js'

const useCostStore = create((set) => ({
  breakdownByProject: {},  // { [projectId]: developer[] }
  loading: false,

  fetchBreakdown: async (projectId, sprintId = null) => {
    set({ loading: true })
    try {
      const breakdown = await costApi.getCostBreakdown(projectId, sprintId)
      set((s) => ({
        breakdownByProject: { ...s.breakdownByProject, [projectId]: breakdown },
      }))
      return breakdown
    } finally {
      set({ loading: false })
    }
  },

  clearProject: (projectId) =>
    set((s) => {
      const next = { ...s.breakdownByProject }
      delete next[projectId]
      return { breakdownByProject: next }
    }),
}))

export default useCostStore
```

---

### `client/src/pages/CostPage.jsx` (component, request-response)

**Analog:** `client/src/pages/TimePage.jsx` (lines 1-80) — data-table page with useParams + useEffect fetch + loading state + tabular display. Also `client/src/pages/SprintPage.jsx` (lines 1-33) for Zustand store integration + user/role derivation pattern.

**Page skeleton pattern** (TimePage.jsx lines 1-49):
```javascript
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

export default function TimePage() {
  const { id: projectId } = useParams()
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getProjectTimeLogs(projectId)
      .then(setLogs)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [projectId])

  if (loading) {
    return <div className="text-gray-400 text-sm">Cargando registros de tiempo...</div>
  }
  // ...
}
```

**Role derivation from project members** (SprintPage.jsx lines 26-27):
```javascript
const currentMember = currentProject?.members?.find((m) => m.userId === user?.id)
const isScrumMaster = currentMember?.scrumRole === ScrumRole.SCRUM_MASTER
```

**Table styling** (TimePage.jsx lines 82-120 — dark theme table with text-white, bg-gray-800/900, border-gray-800):
```javascript
<table className="w-full text-sm text-left">
  <thead>
    <tr className="border-b border-gray-800">
      <th className="py-2 pr-4 text-gray-500 font-normal">...</th>
    </tr>
  </thead>
  <tbody>
    <tr className="border-b border-gray-800/50">
      <td className="py-2 pr-4 text-white">...</td>
    </tr>
  </tbody>
</table>
```

**Data-driven cost column visibility** (from COST-06 pattern — no client-side role check):
```javascript
// Do NOT use: if (user.scrumRole !== 'DEVELOPER') showCostColumns
// DO use: check if server returned cost fields on the first item
const hasCostData = breakdown.length > 0 && 'estimatedCost' in breakdown[0]
```

**Sprint selector integration pattern** (uses useSprintStore — copy from SprintPage.jsx lines 14-16):
```javascript
const activeSprint = useSprintStore((s) => s.activeSprint)
const fetchSprints = useSprintStore((s) => s.fetchSprints)
```

**CostPage.jsx full structure**:
```javascript
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import useCostStore from '../stores/useCostStore.js'
import useSprintStore from '../stores/useSprintStore.js'
import useProjectStore from '../stores/useProjectStore.js'
import useAuthStore from '../stores/useAuthStore.js'

export default function CostPage() {
  const { id: projectId } = useParams()
  const fetchBreakdown = useCostStore((s) => s.fetchBreakdown)
  const breakdownByProject = useCostStore((s) => s.breakdownByProject)
  const loading = useCostStore((s) => s.loading)
  const activeSprint = useSprintStore((s) => s.activeSprint)
  const fetchSprints = useSprintStore((s) => s.fetchSprints)
  const [selectedSprintId, setSelectedSprintId] = useState(null)

  const breakdown = breakdownByProject[projectId] ?? []
  const hasCostData = breakdown.length > 0 && 'estimatedCost' in breakdown[0]

  useEffect(() => {
    fetchSprints(projectId)
  }, [projectId, fetchSprints])

  useEffect(() => {
    if (activeSprint && !selectedSprintId) {
      setSelectedSprintId(activeSprint.id)
    }
  }, [activeSprint, selectedSprintId])

  useEffect(() => {
    fetchBreakdown(projectId, selectedSprintId)
  }, [projectId, selectedSprintId, fetchBreakdown])

  if (loading) return <div className="text-gray-400 text-sm">Cargando costes...</div>

  return (
    // table rendering — hasCostData drives cost column visibility
  )
}
```

---

### `client/src/App.jsx` and `client/src/components/layout/Sidebar.jsx` (extend)

**Analog:** themselves.

**Route registration pattern** (App.jsx lines 36-37):
```javascript
<Route path="/projects/:id/time" element={<TimePage />} />
```

**New route to add** (after TimePage route):
```javascript
import CostPage from './pages/CostPage.jsx'
// ...
<Route path="/projects/:id/cost" element={<CostPage />} />
```

**Sidebar nav link pattern** (Sidebar.jsx lines 15-20):
```javascript
const navLinks = [
  { to: `/projects/${project.id}/board`, label: 'Sprint' },
  { to: `/projects/${project.id}/backlog`, label: 'Backlog' },
  { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
  { to: `/projects/${project.id}/time`, label: 'Tiempo' },
]
```

**New entry to add** (after Tiempo):
```javascript
  { to: `/projects/${project.id}/cost`, label: 'Costes' },
```

---

### `server/tests/cost.test.js` (test)

**Analog:** `server/tests/backlog.test.js` (lines 1-33) for mock setup + single it() pattern; `server/tests/sprints.test.js` (lines 1-48) for multi-describe + guard tests.

**Mock factory pattern** (backlog.test.js lines 1-14 — copy and extend):
```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn(), findMany: vi.fn() },
    companyMember: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    timeLog: { groupBy: vi.fn() },
    task: { groupBy: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { getCostBreakdown, updateMemberRate } from '../src/modules/cost/cost.service.js'
```

**Guard test pattern** (sprints.test.js lines 22-48 — describe + beforeEach clearAllMocks):
```javascript
describe('COST-06: getCostBreakdown strips cost fields for DEVELOPER', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns no hourlyRate key for DEVELOPER caller', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER' })
    prisma.timeLog.groupBy.mockResolvedValue([])
    prisma.task.groupBy.mockResolvedValue([])
    prisma.projectMember.findMany.mockResolvedValue([])
    const result = await getCostBreakdown('proj-1', null, 'user-dev')
    expect(result.every((r) => !('hourlyRate' in r))).toBe(true)
    expect(result.every((r) => !('estimatedCost' in r))).toBe(true)
    expect(result.every((r) => !('actualCost' in r))).toBe(true)
  })
})
```

**Service-level assertion pattern** (backlog.test.js lines 21-32 — `expect.objectContaining`):
```javascript
expect(prisma.companyMember.update).toHaveBeenCalledWith(
  expect.objectContaining({
    data: expect.objectContaining({ hourlyRate: 75, currency: 'USD' }),
  })
)
```

---

## Shared Patterns

### Authentication (all new route files)
**Source:** `server/src/modules/sprints/sprints.routes.js` lines 6-7
**Apply to:** `cost.routes.js`
```javascript
router.use(authenticate)
```

### Guard sequence (all new service functions accepting projectId)
**Source:** `server/src/modules/time-logs/time-logs.service.js` lines 163-169
**Apply to:** `cost.service.getCostBreakdown`
```javascript
const project = await prisma.project.findUnique({ where: { id: projectId } })
if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
await requireSameCompany(project, userId)
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
```

### Guard sequence (company-scoped service functions)
**Source:** `server/src/modules/companies/companies.service.js` lines 79-83
**Apply to:** `companies.service.updateMemberRate`
```javascript
const caller = await getCompanyMember(companyId, callerId)
requireCompanyAdmin(caller)
```

### Error format (all new service functions)
**Source:** `server/src/modules/companies/companies.service.js` lines 86-89
**Apply to:** all new service functions that throw business errors
```javascript
const err = new Error('El usuario no es miembro de esta empresa.')
err.status = 404
throw err
```

### Zod validate helper (all new controllers)
**Source:** `server/src/modules/companies/companies.controller.js` lines 4-13
**Apply to:** `cost.controller.js`, `companies.controller.updateMemberRate`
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

### Global error handler (no new code needed)
**Source:** `server/src/app.js` lines 89-99
**Apply to:** all errors propagated via `next(err)` — already registered
```javascript
app.use((err, _req, res, _next) => {
  const status = err.status ?? 500
  const body = { error: message }
  if (err.details) body.details = err.details
  res.status(status).json(body)
})
```

### Zustand store create pattern (all new stores)
**Source:** `client/src/stores/useBacklogStore.js` lines 1-5
**Apply to:** `useCostStore.js`
```javascript
import { create } from 'zustand'
const useStore = create((set, get) => ({ ... }))
export default useStore
```

### Client axios API pattern (all new api files)
**Source:** `client/src/api/sprints.api.js` lines 1-5
**Apply to:** `cost.api.js`
```javascript
import api from './axios.js'
export const getSomething = (id) =>
  api.get(`/resource/${id}`).then((r) => r.data)
```

---

## No Analog Found

All files have close analogs. No entries in this section.

---

## Critical Implementation Notes

### COST-06 server-side strip — the only novel pattern
The `stripCostFields` function in `cost.service.js` has no direct analog in the codebase. It uses JavaScript object destructuring to delete keys before serialization:
```javascript
function stripCostFields(breakdown) {
  return breakdown.map(({ hourlyRate, estimatedCost, actualCost, ...rest }) => rest)
}
```
The check `member.scrumRole === 'DEVELOPER'` uses the same `scrumRole` field already present on `ProjectMember` (verified in `permissions.js` line 101: `member.scrumRole !== 'SCRUM_MASTER'`).

### Prisma Decimal — mandatory Number() conversion
`CompanyMember.hourlyRate` is `Decimal?`. Prisma returns `Prisma.Decimal` (a class instance). Arithmetic without conversion produces silent NaN:
```javascript
// WRONG — silent NaN:
const cost = estimatedHours * companyMember.hourlyRate

// CORRECT:
const rateNum = companyMember.hourlyRate ? Number(companyMember.hourlyRate) : 0
const cost = estimatedHours * rateNum
```

### TaskDetail.jsx — estimatedHours already wired
`client/src/components/kanban/TaskDetail.jsx` lines 227-237 already render the `estimatedHours` input field and call `handleUpdate({ estimatedHours })`. The field is also already in `tasks.controller.js` Zod schema (line 11: `estimatedHours: z.number().positive().optional()`). No changes needed to TaskDetail or the tasks controller for COST-01.

### companyId may be null (legacy projects)
`requireSameCompany` in `permissions.js` line 59 returns early if `project.companyId` is null. The cost service must pass the project object (not just projectId) to the guard:
```javascript
await requireSameCompany(project, userId)  // project object, not projectId string
```
For cost breakdown, `companyId` is also needed to look up `CompanyMember` rates. When `project.companyId` is null, `companyMembers` query returns empty array and all rates default to 0.

---

## Metadata

**Analog search scope:** `server/src/modules/` (all 12 modules), `client/src/` (stores, api, pages, components)
**Files scanned:** 22
**Pattern extraction date:** 2026-04-20
