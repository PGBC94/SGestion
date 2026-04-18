---
phase: 01-foundation
reviewed: 2026-04-17T00:00:00Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - client/src/api/axios.js
  - client/src/api/companies.api.js
  - client/src/constants/enums.js
  - client/src/pages/ProjectsPage.jsx
  - client/src/stores/useCompanyStore.js
  - server/package.json
  - server/prisma/migrations/20260418024720_phase1_indexes/migration.sql
  - server/prisma/schema.prisma
  - server/src/app.js
  - server/src/lib/enums.js
  - server/src/modules/auth/auth.service.js
  - server/src/modules/bugs/bugs.service.js
  - server/src/modules/checklists/checklists.service.js
  - server/src/modules/companies/companies.controller.js
  - server/src/modules/companies/companies.routes.js
  - server/src/modules/companies/companies.service.js
  - server/src/modules/labels/labels.service.js
  - server/src/modules/projects/projects.service.js
  - server/src/modules/tasks/tasks.service.js
  - server/src/modules/teams/teams.controller.js
  - server/src/modules/teams/teams.routes.js
  - server/src/modules/teams/teams.service.js
  - server/src/modules/time-logs/time-logs.service.js
  - server/tests/auth.test.js
  - server/tests/companies.test.js
  - server/tests/permissions.test.js
  - server/tests/teams.test.js
  - server/tests/tenant-isolation.test.js
  - server/src/lib/permissions.js
findings:
  critical: 3
  warning: 4
  info: 3
  total: 10
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-04-17
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Phase 1 foundation code was reviewed across the full stack: permissions library, all service modules, auth, client API layer, and tests. The core architecture is sound — `permissions.js` is properly centralized (Phase 1 gate check passes: no `function getMember` or `function requireMember` exists in any module directory), refresh token rotation uses `prisma.$transaction` correctly (INFR-04 satisfied), and `requireNotViewer` uses the correct `role === 'VIEWER'` comparison throughout.

Three critical security issues were found:

1. `assignToProject` in `teams.service.js` does not verify the target project belongs to the same company as the team, allowing cross-company project assignment.
2. `removeMember` in `companies.service.js` allows a company ADMIN to remove the company OWNER, permanently orphaning the company.
3. `updateLog` and `deleteLog` in `time-logs.service.js` lack ownership checks, allowing any project member to modify or delete another user's time logs.

---

## Critical Issues

### CR-01: Cross-Company Project Assignment in assignToProject

**File:** `server/src/modules/teams/teams.service.js:76-101`
**Issue:** `assignToProject` verifies that the caller is a company admin (via `getCompanyMember(team.companyId, callerId)`) but never checks that the target `projectId` belongs to the same company as the team. A company ADMIN can supply any `projectId` — including one belonging to a different company — and the function will create a `TeamProject` row and auto-provision `ProjectMember` rows for all team members in that foreign project. This is a tenant-isolation bypass.

**Fix:**
```js
export async function assignToProject(teamId, callerId, projectId) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { members: true },
  })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, callerId)
  requireCompanyAdmin(caller)

  // Verify the project belongs to the same company as the team
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  if (project.companyId !== team.companyId) {
    const err = new Error('El proyecto no pertenece a esta empresa.')
    err.status = 403
    throw err
  }

  return prisma.$transaction(async (tx) => {
    // ... rest unchanged
  })
}
```

---

### CR-02: Company ADMIN Can Remove the Company OWNER

**File:** `server/src/modules/companies/companies.service.js:75-81`
**Issue:** `removeMember` calls `requireCompanyAdmin(caller)`, which passes for both ADMIN and OWNER callers. It then deletes the target membership unconditionally. An ADMIN can therefore delete the OWNER's membership, leaving the company without an owner and no path to recover admin control. The only protection currently is that the OWNER must delete themselves — there is no guard preventing an ADMIN from targeting the OWNER row.

**Fix:**
```js
export async function removeMember(companyId, callerId, targetUserId) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)

  // Prevent removing the company OWNER (only the OWNER can delete the company)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  if (target.role === 'OWNER') {
    const err = new Error('No se puede remover al propietario de la empresa.')
    err.status = 400
    throw err
  }

  await prisma.companyMember.delete({
    where: { companyId_userId: { companyId, userId: targetUserId } },
  })
}
```

---

### CR-03: Any Project Member Can Update or Delete Another User's Time Log

**File:** `server/src/modules/time-logs/time-logs.service.js:93-142`
**Issue:** `updateLog` (line 93) and `deleteLog` (line 126) check project membership and VIEWER status but do not verify that the authenticated user owns the log being modified (`log.userId !== userId`). Any non-VIEWER project member can overwrite the timestamps, duration, or summary of a time log belonging to a different user, corrupting productivity analytics. `stopTimer` (line 56) correctly enforces ownership — the same check is absent in the two edit/delete paths.

**Fix — add to both `updateLog` and `deleteLog` after the project/member checks:**
```js
// updateLog — after requireNotViewer(member):
if (log.userId !== userId) {
  const err = new Error('No puedes modificar el registro de tiempo de otro usuario.')
  err.status = 403
  throw err
}

// deleteLog — after requireNotViewer(member):
if (log.userId !== userId) {
  const err = new Error('No puedes eliminar el registro de tiempo de otro usuario.')
  err.status = 403
  throw err
}
```

---

## Warnings

### WR-01: getTeams Passes Unvalidated companyId Query Param to Service

**File:** `server/src/modules/teams/teams.controller.js:32-35`
**Issue:** `getTeams` reads `req.query.companyId` without any validation and passes it directly to the service. When the query param is omitted, `companyId` is `undefined`. The service then calls `getCompanyMember(undefined, userId)`, which executes `prisma.companyMember.findUnique({ where: { companyId_userId: { companyId: undefined, userId } } })`. Prisma throws a type-validation error (P2023), resulting in an unhandled 500 instead of a 422 with a useful message.

**Fix:**
```js
export async function getTeams(req, res, next) {
  try {
    const companyId = req.query.companyId
    if (!companyId || typeof companyId !== 'string') {
      return res.status(422).json({ error: 'Se requiere el parámetro companyId.' })
    }
    const teams = await teamsService.getTeams(companyId, req.user.sub)
    res.json(teams)
  } catch (err) { next(err) }
}
```

---

### WR-02: ProjectsPage Creates Projects Without Attaching the Selected Company

**File:** `client/src/pages/ProjectsPage.jsx:40-54`
**Issue:** When a user selects a company from the dropdown and clicks "Nuevo proyecto", `handleCreate` submits `{ name, description, color }` to `createProject(form)`. The `currentCompany.id` is never included in the request body. The server's `createProject` service does not accept `companyId` in this flow (it is not in `createProjectSchema`). The newly created project will have `companyId = null`, so it won't appear when the user filters by company, and it bypasses tenant isolation for all future reads.

This is a usability bug that also undermines multi-tenancy. The fix requires both client and server changes.

**Fix (client — ProjectsPage.jsx:45):**
```js
const project = await createProject({
  ...form,
  ...(currentCompany ? { companyId: currentCompany.id } : {}),
})
```

**Fix (server — projects.controller.js createProjectSchema):**
```js
const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional(),
  companyId: z.string().optional(),  // add this
})
```

**Fix (server — projects.service.js createProject, inside the transaction):**
```js
const created = await tx.project.create({
  data: {
    name: data.name,
    description: data.description,
    color: data.color,
    status: data.status,
    ownerId,
    companyId: data.companyId ?? null,  // add this
  },
})
```

---

### WR-03: Queued Axios Requests Can Re-Enter the Refresh Loop on Retry Failure

**File:** `client/src/api/axios.js:39-46`
**Issue:** When multiple requests fail with 401 while a refresh is in progress, they are queued in `failedQueue`. When the refresh succeeds, `processQueue` resolves each pending promise with the new access token, and the `.then` callback retries the original request via `api(originalRequest)`. However, `_retry` is never set to `true` on the queued `originalRequest` objects before the retry. If the retried request receives another 401 (e.g., due to a race where the new token is invalid), the interceptor will attempt to refresh again instead of rejecting immediately, potentially creating a second refresh cycle.

**Fix:**
```js
.then((token) => {
  originalRequest.headers.Authorization = `Bearer ${token}`
  originalRequest._retry = true  // prevent re-entry if this retry also gets 401
  return api(originalRequest)
})
```

---

### WR-04: Test Suite Has Zero Real Assertions for Critical Paths

**Files:** `server/tests/companies.test.js`, `server/tests/teams.test.js`, `server/tests/tenant-isolation.test.js`
**Issue:** All test cases in these three files consist of `expect(true).toBe(true)` stubs. The tests pass by construction and provide no safety net. The critical paths left untested include: company creation atomicity (TENT-01), invite-member authorization (TENT-02), team-to-project assignment cross-company guard (TENT-03/04), and the tenant isolation check that blocks cross-company access (TENT-05). Given that CR-01 and CR-02 above are real vulnerabilities, the absence of these tests means the bugs are undetectable by CI.

**Fix:** Implement the test bodies using the same mocking pattern already established in `auth.test.js` and `permissions.test.js`. Priority order: TENT-05 (tenant isolation), TENT-02 (invite auth), TENT-04 (assignToProject cross-company), TENT-01 (createCompany transaction).

---

## Info

### IN-01: server/src/lib/enums.js Is a Partial Mirror of the Schema

**File:** `server/src/lib/enums.js:1-24`
**Issue:** Per `CLAUDE.md`, `server/src/lib/enums.js` and `client/src/constants/enums.js` must be updated in the same migration whenever a new enum is added. The server file currently exports only `TaskStatus`, `ProjectRole`, and `CompanyRole`. The Prisma schema defines four additional enums — `TaskType`, `Priority`, `BugStatus`, `ProjectStatus` — that are used in service-layer validation and DB operations but are absent from the server enum file. Any future code that imports these values from `server/src/lib/enums.js` will get `undefined` at runtime. The client already has all six enum groups.

**Fix:** Add the missing enums to `server/src/lib/enums.js`:
```js
export const TaskType = { FEATURE: 'FEATURE', BUG: 'BUG', TASK: 'TASK', IMPROVEMENT: 'IMPROVEMENT' }
export const Priority = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH', CRITICAL: 'CRITICAL' }
export const BugStatus = { OPEN: 'OPEN', IN_PROGRESS: 'IN_PROGRESS', FIXED: 'FIXED', CLOSED: 'CLOSED' }
export const ProjectStatus = { ACTIVE: 'ACTIVE', ARCHIVED: 'ARCHIVED', COMPLETED: 'COMPLETED' }
```

---

### IN-02: Phase 1 Gate Check — PASSES

**Files:** All `server/src/modules/*/` service files
**Note:** `grep -r "function getMember" server/src/modules/` returns zero results. `grep -r "function requireMember" server/src/modules/` returns zero results. All permission logic is consolidated in `server/src/lib/permissions.js`. The Phase 1 hard gate is satisfied.

---

### IN-03: Refresh Token Rotation — PASSES (INFR-04)

**File:** `server/src/modules/auth/auth.service.js:91-132`
**Note:** The `refresh` function correctly wraps the `delete` (consume old token) and `create` (issue new token) operations in a single `prisma.$transaction`. The JWT signature is verified before entering the transaction. The test in `server/tests/auth.test.js` exercises both the happy path and the replay-attack case. INFR-04 is fully satisfied.

---

_Reviewed: 2026-04-17_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
