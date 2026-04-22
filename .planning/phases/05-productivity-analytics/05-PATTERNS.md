# Phase 5: Productivity Analytics — Pattern Map

**Mapped:** 2026-04-20
**Files analyzed:** 14 (new/modified)
**Analogs found:** 14 / 14

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `server/src/modules/analytics/analytics.routes.js` | route | request-response | `server/src/modules/cost/cost.routes.js` | exact |
| `server/src/modules/analytics/analytics.controller.js` | controller | request-response | `server/src/modules/cost/cost.controller.js` | exact |
| `server/src/modules/analytics/analytics.service.js` | service | CRUD + batch | `server/src/modules/cost/cost.service.js` | exact |
| `server/prisma/schema.prisma` | config | — | existing schema models (Sprint, User) | role-match |
| `server/src/modules/sprints/sprints.service.js` | service | CRUD | self (modify) | self |
| `server/src/app.js` | config | — | self (modify) | self |
| `server/tests/analytics.test.js` | test | — | `server/tests/cost.test.js` | exact |
| `client/src/api/analytics.api.js` | utility | request-response | `client/src/api/cost.api.js` | exact |
| `client/src/stores/useAnalyticsStore.js` | store | request-response | `client/src/stores/useCostStore.js` | exact |
| `client/src/pages/AnalyticsPage.jsx` | component | request-response | `client/src/pages/CostPage.jsx` | exact |
| `client/src/components/layout/Sidebar.jsx` | component | — | self (modify) | self |
| `client/src/App.jsx` | config | — | self (modify) | self |
| `client/src/api/timeLogs.api.js` | utility | request-response | self (modify) | self |
| `server/src/modules/time-logs/time-logs.service.js` | service | CRUD | self (modify) | self |

---

## Pattern Assignments

### `server/src/modules/analytics/analytics.routes.js` (route, request-response)

**Analog:** `server/src/modules/cost/cost.routes.js`

**Complete file pattern** (lines 1-10 of analog):
```javascript
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as analyticsController from './analytics.controller.js'

const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/analytics', analyticsController.getSprintAnalytics)
router.get('/projects/:projectId/analytics/cumulative', analyticsController.getCumulativeAnalytics)

export default router
```

**Key deviation from analog:** Two GET routes instead of one — `getSprintAnalytics` (primary) and `getCumulativeAnalytics` (build endpoint, no UI in Phase 5). Both under `/projects/:projectId/analytics`.

---

### `server/src/modules/analytics/analytics.controller.js` (controller, request-response)

**Analog:** `server/src/modules/cost/cost.controller.js`

**Imports + validate helper** (lines 1-13 of analog):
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
```

**Query schema pattern** (lines 15-17 of analog):
```javascript
const getCostQuerySchema = z.object({
  sprintId: z.string().cuid().optional(),
})
```
Copy exactly — `getAnalyticsQuerySchema` uses the same `sprintId: z.string().cuid().optional()` shape.

**Handler pattern** (lines 19-31 of analog):
```javascript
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
`getSprintAnalytics` and `getCumulativeAnalytics` follow the identical pattern: validate query, call service with `(projectId, sprintId, userId)`, `res.json(result)`, delegate errors to `next(err)`.

---

### `server/src/modules/analytics/analytics.service.js` (service, CRUD + batch)

**Analog:** `server/src/modules/cost/cost.service.js`

**Imports pattern** (lines 1-7 of analog):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireSameCompany,
} from '../../lib/permissions.js'
```

**Guard sequence pattern** (lines 12-21 of analog — used in every exported service function):
```javascript
const project = await prisma.project.findUnique({ where: { id: projectId } })
if (!project) {
  const err = new Error('Proyecto no encontrado.')
  err.status = 404
  throw err
}
await requireSameCompany(project, userId)
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
```

**groupBy + map pattern** (lines 24-37 of analog):
```javascript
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
```
The `Object.fromEntries(rows.map(r => [r.assigneeId, value]))` idiom is the project-wide pattern for turning groupBy results into lookup maps. All analytics `groupBy` calls use this idiom.

**Role-gate pattern** (lines 101-104 of analog — COST-06 equivalent for ANLT):
```javascript
// COST-06: strip cost fields server-side for DEVELOPER role
if (member.scrumRole === 'DEVELOPER') {
  return stripCostFields(breakdown)
}
return breakdown
```
For analytics, replace `stripCostFields` with a row filter:
```javascript
// ANLT role gate: DEVELOPER sees only their own row
if (member.scrumRole === 'DEVELOPER') {
  return allRows.filter((row) => row.userId === userId)
}
return allRows
```

**snapshotSprintMetrics function — new export (no analog — derived from RESEARCH.md Pattern 2):**
This function is called inside `sprints.service.completeSprint`'s `prisma.$transaction` callback. Signature: `export async function snapshotSprintMetrics(sprintId, tx)`. Uses `tx.*` not `prisma.*`. See RESEARCH.md Code Examples section for the complete skeleton. Key structure:
1. `tx.task.groupBy` calls to populate velocity, committed points, doneCommitted count, committedTask count, qualityPass count, reviewed count maps
2. `tx.projectMember.findMany` to anchor developer list (handles zero-DONE-task case)
3. `tx.sprintMetric.createMany({ data, skipDuplicates: true })`

---

### `server/prisma/schema.prisma` (config — add SprintMetric model)

**Analog:** Existing Sprint and User models in the same file.

**SprintMetric model to add** (from RESEARCH.md Code Examples):
```prisma
model SprintMetric {
  id             String  @id @default(cuid())
  sprintId       String
  userId         String
  velocity       Int     @default(0)
  committed      Int     @default(0)
  qualityRate    Float   @default(0)
  commitmentRate Float   @default(0)

  sprint Sprint @relation(fields: [sprintId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([sprintId, userId])
  @@index([userId])
}
```

**Back-relations to add on existing models:**
- `Sprint` model: add `sprintMetrics SprintMetric[]`
- `User` model: add `sprintMetrics SprintMetric[]`

Prisma requires both sides of a relation. `@@unique([sprintId, userId])` is the primary guard against duplicate snapshots (Pitfall 8 in RESEARCH.md).

---

### `server/src/modules/sprints/sprints.service.js` (service — modify completeSprint)

**Analog:** Self. One line replaces the TODO comment.

**Existing transaction block** (lines 178-193 of file):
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
  // TODO (Phase 5): call snapshotSprintMetrics(sprintId, tx) here  ← REPLACE THIS LINE
  return completed
})

emitToProject(sprint.projectId, 'sprint:completed', { sprintId }) // AFTER transaction
```

**Change required:**
1. Add import at top of file: `import { snapshotSprintMetrics } from '../analytics/analytics.service.js'`
2. Replace the TODO comment with: `await snapshotSprintMetrics(sprintId, tx)`
3. After `emitToProject(sprint.projectId, 'sprint:completed', ...)`, add: `emitToProject(sprint.projectId, 'sprint:metricsSnapshotted', { sprintId })`

**Existing imports pattern** (lines 1-9 of file — for reference):
```javascript
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireScrumMasterOrAbove,
  requireScrumMaster,
  requireSameCompany,
} from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'
```

---

### `server/src/app.js` (config — add Phase 5 route block)

**Analog:** Self. One import and one `app.use` call added after the Phase 4 block.

**Existing Phase 4 block** (lines 79-80 of file):
```javascript
// ─── Phase 4 routes (Estimation & Cost) ──────────────────────────────────────
app.use('/api', costRoutes)
```

**Change required — add after line 80:**
```javascript
// ─── Phase 5 routes (Analytics) ──────────────────────────────────────────────
app.use('/api', analyticsRoutes)
```

**Import to add at top of file (after costRoutes import, line 20):**
```javascript
import analyticsRoutes from './modules/analytics/analytics.routes.js'
```

---

### `server/tests/analytics.test.js` (test)

**Analog:** `server/tests/cost.test.js`

**Prisma mock block** (lines 1-14 of analog — exact structure to copy):
```javascript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn(), findMany: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
    sprintMetric: { createMany: vi.fn(), findMany: vi.fn() },
    sprint: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { getSprintAnalytics, snapshotSprintMetrics } from '../src/modules/analytics/analytics.service.js'
```

**`beforeEach` + test block pattern** (lines 22-32 of analog):
```javascript
describe('ANLT-01: snapshotSprintMetrics writes velocity per developer', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls sprintMetric.createMany with velocity = sum of storyPoints DONE', async () => {
    // set up task.groupBy mocks for each of the 6 groupBy calls
    // assert sprintMetric.createMany called with correct velocity value
  })
})
```

**Role-gate test pattern** (lines 122-146 of analog — COST-06 → ANLT-04):
```javascript
describe('ANLT-04: getSprintAnalytics filters to own row for DEVELOPER caller', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns only the calling developer row when scrumRole is DEVELOPER', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER', userId: 'user-dev' })
    prisma.sprint.findUnique.mockResolvedValue({ id: 'sp-1', projectId: 'proj-1', status: 'COMPLETED' })
    prisma.sprintMetric.findMany.mockResolvedValue([
      { userId: 'user-dev', velocity: 5, committed: 8, commitmentRate: 0.6, qualityRate: 1.0 },
      { userId: 'user-other', velocity: 3, committed: 4, commitmentRate: 0.75, qualityRate: 0.5 },
    ])
    const result = await getSprintAnalytics('proj-1', 'sp-1', 'user-dev')
    expect(result).toHaveLength(1)
    expect(result[0].userId).toBe('user-dev')
  })
})
```

**404 isolation test** (lines 151-158 of analog):
```javascript
describe('ANLT-05: getSprintAnalytics missing project returns 404', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 404 when project does not exist', async () => {
    prisma.project.findUnique.mockResolvedValue(null)
    await expect(getSprintAnalytics('bad-id', null, 'user-1')).rejects.toMatchObject({ status: 404 })
  })
})
```

---

### `client/src/api/analytics.api.js` (utility, request-response)

**Analog:** `client/src/api/cost.api.js`

**Complete file pattern** (lines 1-6 of analog):
```javascript
import api from './axios.js'

export const getCostBreakdown = (projectId, sprintId = null) => {
  const params = sprintId ? { sprintId } : {}
  return api.get(`/projects/${projectId}/cost`, { params }).then((r) => r.data)
}
```

**New file pattern — copy and rename:**
```javascript
import api from './axios.js'

export const getSprintAnalytics = (projectId, sprintId = null) => {
  const params = sprintId ? { sprintId } : {}
  return api.get(`/projects/${projectId}/analytics`, { params }).then((r) => r.data)
}

export const getCumulativeAnalytics = (projectId, userId) =>
  api.get(`/projects/${projectId}/analytics/cumulative`, { params: { userId } }).then((r) => r.data)
```

---

### `client/src/stores/useAnalyticsStore.js` (store, request-response)

**Analog:** `client/src/stores/useCostStore.js`

**Complete file pattern** (lines 1-35 of analog):
```javascript
import { create } from 'zustand'
import * as costApi from '../api/cost.api.js'

const useCostStore = create((set) => ({
  breakdownByProject: {}, // { [projectId]: developer[] }
  loading: false,

  fetchBreakdown: async (projectId, sprintId = null) => {
    set({ loading: true })
    try {
      const breakdown = await costApi.getCostBreakdown(projectId, sprintId)
      set((s) => ({
        breakdownByProject: { ...s.breakdownByProject, [projectId]: breakdown },
        loading: false,
      }))
      return breakdown
    } catch (err) {
      set((s) => {
        const next = { ...s.breakdownByProject }
        delete next[projectId]
        return { breakdownByProject: next, loading: false }
      })
      throw err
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

**New file — rename all identifiers:**
- `breakdownByProject` → `analyticsByProject`
- `fetchBreakdown` → `fetchAnalytics`
- `costApi.getCostBreakdown` → `analyticsApi.getSprintAnalytics`
- `useCostStore` → `useAnalyticsStore`
- import source: `'../api/cost.api.js'` → `'../api/analytics.api.js'`

State shape: `{ analyticsByProject: {}, loading: false }`. The `clearProject` pattern is identical — no deviation needed.

---

### `client/src/pages/AnalyticsPage.jsx` (component, request-response)

**Analog:** `client/src/pages/CostPage.jsx`

**Imports + hook setup** (lines 1-30 of analog):
```javascript
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import useCostStore from '../stores/useCostStore.js'
import useSprintStore from '../stores/useSprintStore.js'
```
Replace `useCostStore` with `useAnalyticsStore`. Add recharts imports:
```javascript
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
```

**Sprint selector state pattern** (lines 29-58 of analog):
```javascript
const [selectedSprintId, setSelectedSprintId] = useState(null)
const allSprints = sprintsByProject[projectId] ?? []
const selectableSprints = allSprints.filter(
  (s) => s.status === 'ACTIVE' || s.status === 'COMPLETED'
)

// Default to active sprint once it loads
useEffect(() => {
  if (activeSprint && !selectedSprintId) {
    setSelectedSprintId(activeSprint.id)
  }
}, [activeSprint, selectedSprintId])

// Fetch on project/sprint change
useEffect(() => {
  setError(null)
  fetchBreakdown(projectId, selectedSprintId).catch(() => {
    setError(true)
  })
}, [projectId, selectedSprintId, fetchBreakdown])
```
Copy exactly — replace `fetchBreakdown` with `fetchAnalytics`.

**Sprint selector JSX** (lines 90-103 of analog):
```jsx
<select
  value={selectedSprintId ?? ''}
  onChange={(e) => setSelectedSprintId(e.target.value || null)}
  className="bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-white focus:outline-none"
>
  <option value="">Todos los sprints</option>
  {selectableSprints.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name} {s.status === 'ACTIVE' ? '(activo)' : ''}
    </option>
  ))}
</select>
```
Copy exactly.

**Loading state pattern** (lines 77-79 of analog):
```jsx
if (loading) {
  return <div className="text-gray-400 text-sm">Cargando costos...</div>
}
```
Replace text with `"Cargando analíticas..."`.

**Error state pattern** (lines 105-110 of analog):
```jsx
{error && (
  <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded text-sm text-red-400">
    No se pudo cargar el desglose de costos. Intenta recargar la página.
  </div>
)}
```
Replace error message text with Spanish equivalent for analytics.

**Table header pattern** (lines 161-186 of analog):
```jsx
<thead>
  <tr className="border-b border-gray-800">
    <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
      Desarrollador
    </th>
    <th className="py-3 px-4 text-gray-500 font-normal text-xs uppercase tracking-wider">
      Horas Estimadas
    </th>
    ...
  </tr>
</thead>
```
Column headers for analytics table: `Desarrollador`, `Velocidad (pts)`, `Compromiso %`, `Calidad %`. Same `th` class pattern.

**Developer avatar + name cell** (lines 202-210 of analog):
```jsx
<div className="flex items-center gap-2">
  <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-xs text-white font-bold flex-shrink-0">
    {item.name?.[0]?.toUpperCase()}
  </div>
  <span className="text-white">{item.name}</span>
</div>
```
Copy exactly for developer name column.

**KPI card pattern** (lines 113-146 of analog):
```jsx
<div className="flex-1 bg-gray-900 border border-gray-800 rounded-lg p-4">
  <p className="text-xs text-gray-500 mb-1">Costo Estimado Total</p>
  <p className="text-xl font-bold text-white">{value}</p>
</div>
```
Use same card structure for velocity total (sum of story points completed), average commitment rate, and average quality rate.

**recharts BarChart addition** (new, no analog — from RESEARCH.md Pattern 4):
```jsx
<div className="mt-8 h-[300px]">
  <ResponsiveContainer width="100%" height={300}>
    <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
      <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 12 }} />
      <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
      <Tooltip
        contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', color: '#fff' }}
      />
      <Legend />
      <Bar dataKey="committed" name="Comprometido" fill="#6366f1" />
      <Bar dataKey="completed" name="Completado" fill="#10b981" />
    </BarChart>
  </ResponsiveContainer>
</div>
```
`chartData` shape: `[{ name: dev.name, committed: dev.committed, completed: dev.velocity }]`. Parent div needs explicit height (`h-[300px]`) or `height={300}` on `ResponsiveContainer` — not both relative.

**Percentage formatter (no analog — inlined):**
```javascript
function formatRate(rate) {
  if (rate == null) return '—'
  return `${(rate * 100).toFixed(1)}%`
}
```
Pattern mirrors `formatHours` from `CostPage.jsx` lines 17-20.

---

### `client/src/components/layout/Sidebar.jsx` (component — modify navLinks array)

**Analog:** Self.

**Existing navLinks array** (lines 15-21 of file):
```javascript
const navLinks = [
  { to: `/projects/${project.id}/board`, label: 'Sprint' },
  { to: `/projects/${project.id}/backlog`, label: 'Backlog' },
  { to: `/projects/${project.id}/bugs`, label: 'Bugs' },
  { to: `/projects/${project.id}/time`, label: 'Tiempo' },
  { to: `/projects/${project.id}/cost`, label: 'Costo' },
]
```

**Change required — append one entry:**
```javascript
{ to: `/projects/${project.id}/analytics`, label: 'Analíticas' },
```
No other changes. NavLink rendering loop (lines 23-37) handles the new entry automatically.

---

### `client/src/App.jsx` (config — add route)

**Analog:** Self.

**Existing route block end** (lines 37-38 of file):
```jsx
<Route path="/projects/:id/time" element={<TimePage />} />
<Route path="/projects/:id/cost" element={<CostPage />} />
```

**Changes required:**
1. Add import: `import AnalyticsPage from './pages/AnalyticsPage.jsx'`
2. Add route after CostPage route:
```jsx
<Route path="/projects/:id/analytics" element={<AnalyticsPage />} />
```

---

### `client/src/api/timeLogs.api.js` (utility — add date params)

**Analog:** Self.

**Existing `getProjectTimeLogs`** (line 6-7 of file):
```javascript
export const getProjectTimeLogs = (projectId) =>
  api.get(`/projects/${projectId}/time-logs`).then((r) => r.data)
```

**Change required:**
```javascript
export const getProjectTimeLogs = (projectId, params = {}) =>
  api.get(`/projects/${projectId}/time-logs`, { params }).then((r) => r.data)
```
Caller passes `{ dateFrom, dateTo }` as ISO strings. When `params` is empty `{}`, Axios omits the query string — identical to current behavior (Pitfall 7 guard).

---

### `server/src/modules/time-logs/time-logs.service.js` (service — add date filter)

**Analog:** Self.

**Existing `getProjectTimeLogs`** (lines 163-178 of file):
```javascript
export async function getProjectTimeLogs(projectId, userId) {
  // ... guard sequence ...
  return prisma.timeLog.findMany({
    where: { task: { projectId } },
    include: { ... },
    orderBy: { startedAt: 'desc' },
  })
}
```

**Change required — add optional date filter to `where`:**
```javascript
export async function getProjectTimeLogs(projectId, userId, { dateFrom, dateTo } = {}) {
  // ... guard sequence unchanged ...
  return prisma.timeLog.findMany({
    where: {
      task: { projectId },
      ...(dateFrom ? { startedAt: { gte: new Date(dateFrom) } } : {}),
      ...(dateTo ? { startedAt: { lte: new Date(dateTo) } } : {}),
    },
    include: { ... },
    orderBy: { startedAt: 'desc' },
  })
}
```

The controller `getProjectTimeLogs` (lines 77-80 of `time-logs.controller.js`) must also be updated to extract and pass `dateFrom`/`dateTo` from `req.query`:
```javascript
export async function getProjectTimeLogs(req, res, next) {
  try {
    const { dateFrom, dateTo } = req.query  // add this
    const logs = await timeLogsService.getProjectTimeLogs(
      req.params.projectId,
      req.user.sub,
      { dateFrom, dateTo }  // add this
    )
    res.json(logs)
  } catch (err) {
    next(err)
  }
}
```

---

## Shared Patterns

### Authentication Guard
**Source:** `server/src/modules/cost/cost.routes.js` lines 6-7
**Apply to:** `analytics.routes.js`
```javascript
router.use(authenticate)
```
Every route module uses `router.use(authenticate)` as the first middleware — no per-route `authenticate` calls.

### Project 404 + Tenant Guard Sequence
**Source:** `server/src/modules/cost/cost.service.js` lines 12-21
**Apply to:** `analytics.service.js` (both `getSprintAnalytics` and `getCumulativeAnalytics`)
```javascript
const project = await prisma.project.findUnique({ where: { id: projectId } })
if (!project) {
  const err = new Error('Proyecto no encontrado.')
  err.status = 404
  throw err
}
await requireSameCompany(project, userId)
const member = await getProjectMember(projectId, userId)
requireProjectMember(member)
```
This exact four-step sequence is the first action in every analytics service function. Never inline membership checks.

### Error Delegation Pattern (controllers)
**Source:** `server/src/modules/cost/cost.controller.js` lines 28-30
**Apply to:** `analytics.controller.js`
```javascript
} catch (err) {
  next(err)
}
```
All controller handlers wrap the service call in try/catch and delegate to `next(err)`. The global error handler in `app.js` (lines 93-103) serializes status and message.

### Validate Helper (controllers)
**Source:** `server/src/modules/cost/cost.controller.js` lines 4-13
**Apply to:** `analytics.controller.js`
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
Copy as-is. Not imported from a shared lib — each controller has its own inline copy (existing project convention).

### groupBy → Map idiom
**Source:** `server/src/modules/cost/cost.service.js` lines 35-37
**Apply to:** `analytics.service.js` (all six groupBy calls in `snapshotSprintMetrics` and ACTIVE sprint live path)
```javascript
const actualMap = Object.fromEntries(
  actualRaw.map((r) => [r.userId, (r._sum.durationMinutes ?? 0) / 60])
)
```
Replace `r.userId` with `r.assigneeId` and access the appropriate `_sum` or `_count` field. Always default to `0` with `?? 0`.

### Zustand store error cleanup
**Source:** `client/src/stores/useCostStore.js` lines 18-22
**Apply to:** `useAnalyticsStore.js`
```javascript
set((s) => {
  const next = { ...s.breakdownByProject }
  delete next[projectId]
  return { breakdownByProject: next, loading: false }
})
```
On fetch error, delete the stale projectId key and set `loading: false`. Then rethrow so the page can set its error state.

### Vitest mock ordering
**Source:** `server/tests/cost.test.js` lines 1-16
**Apply to:** `server/tests/analytics.test.js`
```javascript
// Mock prisma BEFORE importing service (vitest hoists vi.mock())
vi.mock('../src/lib/prisma.js', () => ({ prisma: { ... } }))
import { prisma } from '../src/lib/prisma.js'
import { getSprintAnalytics, snapshotSprintMetrics } from '../src/modules/analytics/analytics.service.js'
```
The hoisting order is critical — `vi.mock()` must appear before the service import.

---

## No Analog Found

All 14 files have close analogs. No "no analog" entries.

---

## Metadata

**Analog search scope:** `server/src/modules/cost/`, `client/src/pages/`, `client/src/stores/`, `client/src/api/`, `server/tests/`, `server/src/app.js`, `client/src/App.jsx`, `client/src/components/layout/Sidebar.jsx`
**Files scanned:** 14 analog files read
**Pattern extraction date:** 2026-04-20
