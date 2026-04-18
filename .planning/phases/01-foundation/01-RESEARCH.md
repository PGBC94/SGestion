# Phase 1: Foundation — Research

**Researched:** 2026-04-17
**Domain:** Node.js/Express/Prisma permissions consolidation, multi-tenant Company/Team hierarchy, refresh token security
**Confidence:** HIGH — all findings grounded in direct codebase inspection

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INFR-01 | `getMember`/`requireMember` helpers consolidated into `server/src/lib/permissions.js`; all 6 existing service files updated | Exact helper code confirmed in all 6 files; signatures verified; see "Exact getMember/requireMember Signatures" section |
| INFR-02 | Database indexes added: `@@index([projectId, status])` on Task, `@@index([sprintId, assigneeId, status])` on Task, `@@index([taskId])` on TimeLog, `@@index([userId])` on ProjectMember | Schema confirmed: zero `@@index` directives currently; all four models confirmed present |
| INFR-03 | VIEWER project role enforced via `requireNotViewer` on all write mutations in 6 service files | All write mutations catalogued by file; `requireNotViewer` design specified |
| INFR-04 | Refresh token rotated on use (delete consumed + issue new in `prisma.$transaction`) | `auth.service.js` confirmed: no delete on refresh, hardcoded 7-day expiry; client `axios.js` confirmed: stores old `refreshToken` only, needs new token on rotation |
| TENT-01 | User can create a company/organization as top-level tenant boundary | `Company` model design verified; `companies/` module pattern matches existing routes→controller→service |
| TENT-02 | Company admin can invite users to company by email | Existing `addMember` in `projects.service.js` is the pattern; findByEmail → create membership |
| TENT-03 | Company admin can create teams and assign company members to teams | `Team`/`TeamMember` design verified against architecture docs |
| TENT-04 | Teams can be assigned to projects within the company | `TeamProject` join model design; project gets nullable `companyId` FK |
| TENT-05 | All project data scoped to its company — cross-company access blocked server-side | `requireSameCompany(project, user)` guard design; every service accepting `projectId` must call it |
</phase_requirements>

---

## Summary

Phase 1 is a **pure infrastructure phase** — no user-visible features until the Company/Team module. The first half (INFR-01 through INFR-04) is mechanical refactoring and security hardening of the existing six service files. The second half (TENT-01 through TENT-05) adds two new server modules (`companies/`, `teams/`) and their client counterparts, plus a Prisma migration that introduces the multi-tenant hierarchy.

The codebase is in a clean, well-understood state. All six service files use identical `getMember`/`requireMember` function bodies — the consolidation is purely mechanical with no logic changes. The only security gap is the refresh token implementation, which does not delete the consumed token. The Prisma schema has no indexes beyond FK constraints — all four required indexes are net-new.

The `requireSameCompany` guard is the most critical security item in the second half. Every service function that accepts a `projectId` from a URL parameter (currently five in `projects.service.js` and all functions across the other five service files) must call this guard once the `Company` model and `Project.companyId` FK exist.

**Primary recommendation:** Execute in strict order: (1) create `permissions.js` and update all 6 service files, (2) verify grep returns zero results, (3) fix refresh token, (4) add schema indexes, (5) add Company/Team migration, (6) build companies/teams modules. Do not start TENT-01 work until INFR-01 is verified complete.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Permission guard consolidation | API / Backend (`server/src/lib/`) | — | Authorization is service-layer only; no middleware involvement per existing pattern |
| VIEWER enforcement | API / Backend (service functions) | — | Write mutations are service functions; `requireNotViewer` called at service start |
| Refresh token rotation | API / Backend (`auth.service.js`) | Browser / Client (`axios.js`) | Server issues + stores new token; client must persist it on receipt |
| Database indexes | Database / Storage (Prisma migration) | — | Pure schema migration, no application code change |
| Company/Team CRUD | API / Backend (`companies/`, `teams/` modules) | — | Standard module pattern |
| Company context (client) | Browser / Client (Zustand store + api layer) | — | `useCompanyStore`, `companies.api.js` |
| Tenant isolation guard | API / Backend (service functions via `requireSameCompany`) | — | Guard must be at service layer, not middleware, per existing pattern |
| `server/src/lib/enums.js` | API / Backend (shared constants) | Browser / Client (mirrored in `client/src/constants/enums.js`) | Prisma schema is authoritative; JS files mirror manually |

---

## Standard Stack

### Core (already installed — no new packages for Phase 1)

| Library | Version | Purpose | Status |
|---------|---------|---------|--------|
| Prisma | ^6.0.0 | ORM + migration runner | Installed [VERIFIED: server/package.json] |
| Express | ^4.21.2 | HTTP server | Installed [VERIFIED: server/package.json] |
| Zod | ^3.24.1 | Request body validation in controllers | Installed [VERIFIED: server/package.json] |
| jsonwebtoken | ^9.0.2 | JWT sign/verify | Installed [VERIFIED: server/package.json] |
| Zustand | ^5.0.12 | Client state management | Installed [VERIFIED: client/package.json] |
| axios | ^1.7.9 | Client HTTP requests | Installed [VERIFIED: client/package.json] |

**Phase 1 installs zero new packages.** [VERIFIED: confirmed against SUMMARY.md and package.json files]

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `ms` (transitive via jsonwebtoken) | — | Parse duration strings like `"7d"` | Use in `refreshTokenExpiresAt()` fix to parse `JWT_REFRESH_EXPIRES_IN` |

**Version verification:** No new packages to verify for Phase 1.

---

## Architecture Patterns

### System Architecture Diagram

```
HTTP Request
    │
    ▼
authenticate middleware (JWT → req.user.sub)
    │
    ▼
Controller (validate body via Zod)
    │
    ▼
Service function
    ├── getProjectMember(projectId, userId)          ← from permissions.js
    ├── requireProjectMember(member)                  ← from permissions.js
    ├── requireNotViewer(member)                      ← from permissions.js [new]
    ├── requireSameCompany(project, requestingUser)   ← from permissions.js [new]
    │
    ▼
Prisma query (with companyId filter once Company model exists)
    │
    ▼
Response JSON
```

**Company-scoped requests (new modules):**
```
HTTP Request (/api/companies/:companyId/...)
    │
    ▼
authenticate middleware
    │
    ▼
Controller (validate body)
    │
    ▼
Service function
    ├── getCompanyMember(companyId, userId)   ← from permissions.js
    ├── requireCompanyMember(member)           ← from permissions.js
    └── requireCompanyAdmin(member)            ← from permissions.js [for write ops]
    │
    ▼
Prisma query (scoped to companyId from URL param)
    │
    ▼
Response JSON
```

### Recommended Project Structure

```
server/src/
├── lib/
│   ├── permissions.js     ← NEW: consolidated guards (replaces all local copies)
│   ├── enums.js           ← NEW: TaskStatus, ProjectRole, CompanyRole constants
│   ├── prisma.js          (existing)
│   └── socket.js          (existing)
├── modules/
│   ├── companies/         ← NEW
│   │   ├── companies.routes.js
│   │   ├── companies.controller.js
│   │   └── companies.service.js
│   ├── teams/             ← NEW
│   │   ├── teams.routes.js
│   │   ├── teams.controller.js
│   │   └── teams.service.js
│   ├── auth/              (existing — fix refresh token)
│   ├── projects/          (existing — update to import from permissions.js)
│   ├── tasks/             (existing — update to import from permissions.js)
│   ├── bugs/              (existing — update to import from permissions.js)
│   ├── checklists/        (existing — update to import from permissions.js)
│   ├── labels/            (existing — update to import from permissions.js)
│   └── time-logs/         (existing — update to import from permissions.js)

client/src/
├── api/
│   └── companies.api.js   ← NEW
├── stores/
│   └── useCompanyStore.js ← NEW
├── constants/
│   └── enums.js           (existing — add CompanyRole)
└── pages/
    └── ProjectsPage.jsx   (existing — update to require company context)
```

### Pattern 1: permissions.js Export Shape

**What:** Centralized auth guards imported by every service file.
**When to use:** Start of every exported service function.

```javascript
// Source: derived from existing getMember/requireMember in all 6 service files
// server/src/lib/permissions.js

import { prisma } from './prisma.js'

// ─── Project-level guards ────────────────────────────────────────────────────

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

export function requireNotViewer(member) {
  if (!member || member.role === 'VIEWER') {
    const err = new Error('Los observadores no pueden realizar esta acción.')
    err.status = 403
    throw err
  }
}

// ─── Tenant isolation ────────────────────────────────────────────────────────

export function requireSameCompany(project, requestingUser) {
  // Called after project is loaded. project.companyId may be null for
  // projects created before multi-tenancy was introduced.
  if (project.companyId && requestingUser.companyId !== project.companyId) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

// ─── Company-level guards ────────────────────────────────────────────────────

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

// ─── Scrum role guards (Phase 2 stubs — implemented in Phase 2) ─────────────
// Export signatures now so Phase 2 can fill in the body without changing callers.

export function requireScrumMasterOrAbove(member) {
  // Phase 2: check member.scrumRole === 'SCRUM_MASTER'
  throw new Error('requireScrumMasterOrAbove: not yet implemented (Phase 2)')
}

export function requireProductOwner(member) {
  // Phase 2: check member.scrumRole in ['PRODUCT_OWNER', 'SCRUM_MASTER']
  throw new Error('requireProductOwner: not yet implemented (Phase 2)')
}
```

**Note on `requireSameCompany` signature:** The function receives `project` (the loaded Prisma Project object) and `requestingUser`. Since `requestingUser.companyId` does not exist on the JWT payload (JWT carries only `sub` and `role`), the caller must load the requesting user's company context separately — either via `getCompanyMember` from the URL param, or by looking up the user's primary company. The exact resolution strategy should be: for project-scoped routes, the companyId comes from the loaded project's `companyId` field; the guard checks that the caller is a member of that company via `getCompanyMember(project.companyId, userId)`. See "Common Pitfall 3" below for the implementation approach.

### Pattern 2: Service File Update (INFR-01 mechanical refactor)

**What:** Replace local helper definitions with imports from permissions.js.
**When to use:** Every existing service file.

```javascript
// Source: current tasks.service.js lines 1-31 (to be replaced)
// BEFORE (each of the 6 files):
import { prisma } from '../../lib/prisma.js'

async function getMember(projectId, userId) { ... }
function requireMember(member) { ... }
function requireOwnerOrAdmin(member) { ... }

// AFTER:
import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireOwner,        // only in projects.service.js
  requireNotViewer,
} from '../../lib/permissions.js'

// Replace all: getMember → getProjectMember, requireMember → requireProjectMember
```

### Pattern 3: Refresh Token Rotation (INFR-04)

**What:** Atomic delete + create of refresh token; derive expiry from env var.
**When to use:** `auth.service.js` refresh function.

```javascript
// Source: derived from current auth.service.js lines 87-110
// Current: verifies JWT, finds stored token, issues NEW access token only
// Fixed:   also deletes consumed token + issues new refresh token in transaction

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
    const stored = await tx.refreshToken.findUnique({
      where: { token: refreshToken },
    })
    if (!stored || stored.expiresAt < new Date()) {
      const err = new Error('Refresh token inválido o expirado.')
      err.status = 401
      throw err
    }

    // Delete consumed token (rotation — replays now return 401)
    await tx.refreshToken.delete({ where: { token: refreshToken } })

    // Issue new tokens
    const tokenPayload = { sub: payload.sub, role: payload.role }
    const newAccessToken = generateAccessToken(tokenPayload)
    const newRefreshToken = generateRefreshToken(tokenPayload)

    await tx.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: payload.sub,
        expiresAt: refreshTokenExpiresAt(),
      },
    })

    return { accessToken: newAccessToken, refreshToken: newRefreshToken }
  })

  return result
}

// Fix refreshTokenExpiresAt to derive from env var:
function refreshTokenExpiresAt() {
  // Parse JWT_REFRESH_EXPIRES_IN (e.g., "7d") into milliseconds
  // jsonwebtoken's dependency tree includes 'ms' package
  const ms = require('ms')  // or: import ms from 'ms' if available
  const duration = ms(env.JWT_REFRESH_EXPIRES_IN)
  return new Date(Date.now() + duration)
}
```

**Client update required:** `client/src/api/axios.js` currently only stores `data.accessToken` on refresh (line 67). Must also store `data.refreshToken`:

```javascript
// client/src/api/axios.js line 66-67 — AFTER:
localStorage.setItem('accessToken', data.accessToken)
localStorage.setItem('refreshToken', data.refreshToken)  // ADD THIS LINE
```

### Pattern 4: New Module Structure (companies/ and teams/)

**What:** Follows existing routes→controller→service pattern exactly.
**When to use:** All new modules.

```javascript
// companies.routes.js — mirrors projects.routes.js structure
import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as companiesController from './companies.controller.js'

const router = Router()
router.use(authenticate)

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

```javascript
// companies.controller.js — mirrors tasks.controller.js validate() pattern
import { z } from 'zod'
import * as companiesService from './companies.service.js'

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

// Zod schemas + controller functions follow...
```

```javascript
// companies.service.js — follows getMember/requireMember pattern, now via import
import { prisma } from '../../lib/prisma.js'
import {
  getCompanyMember,
  requireCompanyMember,
  requireCompanyAdmin,
} from '../../lib/permissions.js'

export async function createCompany(userId, data) {
  return prisma.$transaction(async (tx) => {
    const company = await tx.company.create({ data: { ...data } })
    await tx.companyMember.create({
      data: { companyId: company.id, userId, role: 'OWNER' },
    })
    return company
  })
}

export async function inviteMember(companyId, callerId, { email, role }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  // ...find user by email, create CompanyMember...
}
```

### Pattern 5: Prisma Schema Migration (INFR-02 + TENT new models)

```prisma
// Migration 1 (INFR-02): Add indexes to existing models
// server/prisma/schema.prisma — Task model additions:
model Task {
  // ... all existing fields unchanged ...
  @@index([projectId, status])
  @@index([sprintId, assigneeId, status])   // sprintId doesn't exist yet — add placeholder
}

model TimeLog {
  // ... all existing fields unchanged ...
  @@index([taskId])
}

model ProjectMember {
  // ... all existing fields unchanged ...
  @@index([userId])
}

// Migration 2 (TENT): New models
enum CompanyRole {
  OWNER
  ADMIN
  MEMBER
}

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

// Project model extension:
model Project {
  // ... all existing fields unchanged ...
  companyId String?

  company  Company?      @relation(fields: [companyId], references: [id])
  teams    TeamProject[]

  @@index([companyId])
}

// User model extension (add company relations):
model User {
  // ... all existing fields unchanged ...
  companyMembers CompanyMember[]
  teamMembers    TeamMember[]
}
```

**Migration strategy:** Split into two separate Prisma migrations:
1. `phase1_indexes` — adds `@@index` to Task, TimeLog, ProjectMember (no data change, zero downtime)
2. `phase1_company_team` — adds Company, CompanyMember, Team, TeamMember, TeamProject models; extends Project with nullable `companyId`

Keeping them separate means the index migration can be reviewed and deployed independently.

**Note on `@@index([sprintId, assigneeId, status])` on Task:** The `sprintId` field does not exist on Task yet (it is a Phase 2 addition). The INFR-02 requirement lists this index. The planner should either: (a) add only the `sprintId`-independent indexes in Phase 1 and defer the compound index to Phase 2 when `sprintId` is added, or (b) add `sprintId String?` to Task now in Phase 1 (inert field) so the compound index can be created. Option (a) is recommended — splitting preserves atomicity. [ASSUMED — verify with user]

### Anti-Patterns to Avoid

- **Local getMember definitions:** Any new service file that defines `getMember` locally, not via import from `permissions.js`, defeats INFR-01. The Phase 1 hard gate grep check catches this.
- **Client-side VIEWER hiding:** `requireNotViewer` must be called server-side in the service function. Hiding write controls in the UI is insufficient.
- **Middleware for company scoping:** Do not add Express middleware that reads `req.params.companyId` and attaches company to `req`. Use explicit `getCompanyMember()` at service function start — matching the existing project member pattern.
- **companyId in JWT payload:** JWT carries only `sub` and `role`. Company context comes from URL params + DB lookup, not the token.
- **refresh token without returning new token:** If `auth.service.refresh()` issues a new refresh token but the controller does not include it in the response, all client sessions break on next refresh cycle. The controller's response shape must change from `{ accessToken }` to `{ accessToken, refreshToken }`.

---

## Exact getMember/requireMember Signatures Found in Each Service File

[VERIFIED: direct file inspection]

All six files share identical `getMember` and `requireMember` signatures:

```javascript
// Identical body in: tasks, bugs, checklists, labels, projects, time-logs
async function getMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
}

function requireMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}
```

Additional helpers per file:

| File | Additional local helpers |
|------|--------------------------|
| `tasks.service.js` | `requireOwnerOrAdmin(member)`, `requireTask(task)` |
| `projects.service.js` | `requireOwnerOrAdmin(member)`, `requireOwner(member)`, `requireProject(project)` |
| `labels.service.js` | `requireOwnerOrAdmin(member)` |
| `bugs.service.js` | `getTaskAndValidateMember(taskId, userId)` composite helper |
| `checklists.service.js` | `getTaskAndValidateMember(taskId, userId)` composite helper |
| `time-logs.service.js` | `getTaskAndValidateMember(taskId, userId)` composite helper |

**`requireTask`, `requireProject` are NOT shared** — these are entity-not-found guards, not permission guards. They remain local to their respective service files.

**`getTaskAndValidateMember`** is a composite pattern that appears in bugs, checklists, and time-logs. This should become a utility in `permissions.js` as `getTaskMember(taskId, userId)` or remain in each file (acceptable either way since it is not a permission function). Recommendation: keep composite in each file to minimize the scope of INFR-01 change.

---

## Write Mutations Requiring requireNotViewer (INFR-03)

[VERIFIED: direct inspection of all 6 service files]

Every exported function that writes to the database AND currently calls only `requireMember` (not `requireOwnerOrAdmin`) needs `requireNotViewer` added. Functions already calling `requireOwnerOrAdmin` are already protected (VIEWER cannot be OWNER or ADMIN).

### tasks.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `createTask` | `requireMember` | YES |
| `updateTask` | `requireMember` | YES |
| `updateStatus` | `requireMember` | YES |
| `reorderTasks` | `requireMember` | YES |
| `addLabel` | `requireMember` | YES |
| `removeLabel` | `requireMember` | YES |
| `deleteTask` | `requireOwnerOrAdmin` | No (protected) |

### bugs.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `createBug` | `requireMember` (via `getTaskAndValidateMember`) | YES |
| `updateBug` | `requireMember` | YES |
| `deleteBug` | `requireMember` | YES |

### checklists.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `createItem` | `requireMember` (via `getTaskAndValidateMember`) | YES |
| `updateItem` | `requireMember` | YES |
| `deleteItem` | `requireMember` | YES |
| `reorderItems` | `requireMember` | YES |

### labels.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `createLabel` | `requireMember` | YES |
| `updateLabel` | `requireOwnerOrAdmin` | No (protected) |
| `deleteLabel` | `requireOwnerOrAdmin` | No (protected) |

### projects.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `addMember` | `requireOwnerOrAdmin` | No (protected) |
| `removeMember` | `requireOwnerOrAdmin` | No (protected) |
| `updateProject` | `requireOwnerOrAdmin` | No (protected) |
| `deleteProject` | `requireOwner` | No (protected) |
| `createProject` | no member check (creator becomes OWNER) | No |

### time-logs.service.js — mutations needing requireNotViewer

| Function | Current guard | Needs requireNotViewer? |
|----------|--------------|-------------------------|
| `startTimer` | `requireMember` (via `getTaskAndValidateMember`) | YES |
| `updateLog` | `requireMember` | YES |
| `deleteLog` | `requireMember` | YES |
| `stopTimer` | userId === log.userId check only | YES — user could be VIEWER |

**Special case — `stopTimer`:** Currently checks `log.userId !== userId` (can only stop own timer) but does not call `requireMember` or `requireNotViewer`. Must add member lookup + `requireNotViewer` before the userId check.

**Total write mutations needing `requireNotViewer` added:** 17 across 5 files.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JWT duration parsing | Custom string → ms converter | `ms` package (transitive dep of jsonwebtoken) | Edge cases: `"7d"`, `"2h"`, `"30m"` all valid |
| Password hashing | Custom hash/salt | `bcrypt` (already installed) | Already used in `auth.service.js:37` |
| Request validation | Manual `typeof` checks | Zod (already installed) | Already used in every controller file |
| Database transactions | Manual rollback | `prisma.$transaction()` | Already used in `projects.service.js:42`, needed for refresh token rotation |
| Error response shape | Per-function error objects | Follow existing `err.status` + `err.message` pattern | Global error handler in `app.js:74-83` reads this shape |

**Key insight:** Phase 1 has no new problems — every needed tool already exists in the codebase. The work is mechanical consolidation, not invention.

---

## Common Pitfalls

### Pitfall 1: Partial permissions.js Consolidation
**What goes wrong:** One of the 6 service files still defines a local `getMember` function after the refactor. Phase 2 adds Scrum role checks to `permissions.js` — those checks never execute for the missed file.
**Why it happens:** Developer updates 5 of 6 files, marks INFR-01 complete, moves to TENT-01.
**How to avoid:** Do not declare INFR-01 done until the grep hard gate passes. Grep must be run after every file is edited, not once at the end.
**Warning signs:** `grep -r "function getMember" server/src/modules/` returns any results.

### Pitfall 2: requireNotViewer in Wrong Location
**What goes wrong:** `requireNotViewer` is added in the controller instead of the service. Direct service function calls (e.g., from integration tests or future internal callers) bypass it.
**Why it happens:** Controller is the last touched layer before the service call.
**How to avoid:** Add `requireNotViewer(member)` immediately after `requireProjectMember(member)` inside the service function, not in the controller handler. The existing pattern puts all auth checks in the service.

### Pitfall 3: requireSameCompany Signature Ambiguity
**What goes wrong:** `requireSameCompany(project, user)` needs the caller's `companyId`, but `req.user` from JWT only has `sub` and `role` — not `companyId`.
**Why it happens:** Assuming JWT payload contains company context when it doesn't.
**How to avoid:** The guard signature is `requireSameCompany(project, callerId)` where `callerId = req.user.sub`. Inside the guard, call `getCompanyMember(project.companyId, callerId)` and throw 403 if not found. This makes the guard async:

```javascript
export async function requireSameCompany(project, callerId) {
  if (!project.companyId) return  // project predates multi-tenancy, allow access
  const membership = await getCompanyMember(project.companyId, callerId)
  if (!membership) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}
```

**Warning signs:** Service functions calling `requireSameCompany(project, req.user)` (passing the whole user object) — the guard needs `userId`, not the JWT payload.

### Pitfall 4: Refresh Token Response Shape Mismatch
**What goes wrong:** Server now returns `{ accessToken, refreshToken }` from the refresh endpoint. Client `axios.js` interceptor only reads `data.accessToken` (line 67). The new `refreshToken` is silently dropped. On the next refresh cycle, the client sends the old (already-deleted) refresh token and gets 401, logging the user out.
**Why it happens:** Client was written when refresh returned only `{ accessToken }`.
**How to avoid:** Update `client/src/api/axios.js` line 67 to also store `data.refreshToken`. This is a mandatory client-side change paired with the server fix.
**Warning signs:** After fix, logout-and-back-in works but sessions expire after the first refresh cycle.

### Pitfall 5: slug Uniqueness Constraint on Company Model
**What goes wrong:** `Company.slug` has `@unique`. If company creation does not auto-generate a slug from `name`, the API will throw a Prisma `P2002` unique constraint error uncaught.
**Why it happens:** Slug generation not considered during model design.
**How to avoid:** In `companies.service.createCompany()`, auto-generate slug from company name using a simple `name.toLowerCase().replace(/\s+/g, '-')` with a cuid suffix for collision resistance, OR make `slug` optional and nullable in the schema.
**Recommendation:** Make slug auto-derived from name at create time; expose a separate update endpoint if the user wants to rename. [ASSUMED — choose approach before planning]

### Pitfall 6: ms Package Availability for refreshTokenExpiresAt Fix
**What goes wrong:** `ms` is a transitive dependency of `jsonwebtoken` but may not be importable directly in ESM context without explicit package.json listing.
**Why it happens:** Transitive dependencies are not guaranteed importable in all module systems.
**How to avoid:** Verify `ms` is importable via `node --input-type=module -e "import ms from 'ms'; console.log(ms('7d'))"` before using. Fallback: parse the duration string manually with a regex (`/(\d+)([smhd])/.exec(str)`) — safe for the small set of valid values (`15m`, `7d`).
**Warning signs:** `Cannot find package 'ms'` at runtime.

---

## Runtime State Inventory

Phase 1 is not a rename/refactor phase — no existing stored data uses strings being changed. The permissions consolidation is purely source-code level; it does not change any database values. The Company/Team migration adds new tables — it does not rename existing ones.

**Explicit check:** None — Phase 1 adds no runtime state renaming.

---

## Environment Availability

| Dependency | Required By | Available | Notes |
|------------|------------|-----------|-------|
| Node.js | Server | [ASSUMED: yes] | Existing codebase runs |
| PostgreSQL | Prisma migrations | [ASSUMED: yes via Railway] | Existing migrations confirm connectivity |
| `prisma migrate dev` | INFR-02 + TENT migrations | [ASSUMED: yes] | `db:migrate` script in package.json |
| `ms` npm package | refreshTokenExpiresAt fix | [ASSUMED: transitive] | Verify before use — see Pitfall 6 |

**Step 2.6: SKIPPED for external services** — Phase 1 has no new external service dependencies. The only check is whether `ms` is directly importable, which requires a quick runtime probe.

---

## Validation Architecture

`nyquist_validation` is enabled (config.json line 20).

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None installed [VERIFIED: no jest/vitest/mocha in server/package.json or client/package.json] |
| Config file | None — Wave 0 must install |
| Quick run command | `cd server && npx vitest run --reporter=verbose` (after Wave 0 installs vitest) |
| Full suite command | `cd server && npx vitest run` |

**No tests exist in the project.** [VERIFIED: STATE.md "Zero tests" + no test directories found in server/ or client/]

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INFR-01 | `function getMember` not found outside permissions.js | shell/grep | `grep -r "function getMember" server/src/modules/ \|\| echo "PASS"` | N/A — grep command |
| INFR-01 | `function requireMember` not found outside permissions.js | shell/grep | `grep -r "function requireMember" server/src/modules/ \|\| echo "PASS"` | N/A — grep command |
| INFR-02 | Task model has `@@index([projectId, status])` in schema | manual/grep | `grep "projectId, status" server/prisma/schema.prisma` | N/A — grep |
| INFR-03 | VIEWER member cannot create task | unit | `vitest run tests/permissions.test.js` | ❌ Wave 0 |
| INFR-03 | VIEWER member cannot write checklist item | unit | `vitest run tests/permissions.test.js` | ❌ Wave 0 |
| INFR-04 | Replaying consumed refresh token returns 401 | unit | `vitest run tests/auth.test.js` | ❌ Wave 0 |
| INFR-04 | Refresh response includes new refreshToken | unit | `vitest run tests/auth.test.js` | ❌ Wave 0 |
| TENT-01 | User can create company | unit | `vitest run tests/companies.test.js` | ❌ Wave 0 |
| TENT-02 | Company admin can invite user by email | unit | `vitest run tests/companies.test.js` | ❌ Wave 0 |
| TENT-03 | Company admin can create team with members | unit | `vitest run tests/teams.test.js` | ❌ Wave 0 |
| TENT-04 | Team can be assigned to project | unit | `vitest run tests/teams.test.js` | ❌ Wave 0 |
| TENT-05 | User from different company gets 403 on project endpoint | unit | `vitest run tests/tenant-isolation.test.js` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `grep -r "function getMember" server/src/modules/` (INFR-01 gate) + `grep -r "function requireMember" server/src/modules/` (INFR-01 gate)
- **Per wave merge:** `cd server && npx vitest run` (full suite once tests exist)
- **Phase gate:** All grep checks return zero results + all test files green before `/gsd-verify-phase`

### Wave 0 Gaps

- [ ] Install vitest: `cd server && npm install --save-dev vitest`
- [ ] `server/tests/permissions.test.js` — covers INFR-01, INFR-03 (requireNotViewer, requireOwnerOrAdmin, requireProjectMember)
- [ ] `server/tests/auth.test.js` — covers INFR-04 (refresh rotation, 401 on replay)
- [ ] `server/tests/companies.test.js` — covers TENT-01, TENT-02
- [ ] `server/tests/teams.test.js` — covers TENT-03, TENT-04
- [ ] `server/tests/tenant-isolation.test.js` — covers TENT-05 (cross-company 403)

**Note:** Tests require a database connection. Recommend using a separate test database (`DATABASE_URL_TEST` env var) or Prisma's test utilities. This is a non-trivial setup for Wave 0.

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | JWT access + refresh token; bcrypt passwords |
| V3 Session Management | yes | Refresh token rotation (INFR-04); `prisma.$transaction` atomicity |
| V4 Access Control | yes | `permissions.js` guards; `requireNotViewer`; `requireSameCompany` |
| V5 Input Validation | yes | Zod schemas in all controllers |
| V6 Cryptography | no | No new crypto operations; bcrypt already handles passwords |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stale refresh token replay | Spoofing | Token rotation: delete consumed token in `prisma.$transaction` (INFR-04) |
| Cross-tenant project access | Elevation of Privilege | `requireSameCompany(project, userId)` in every service accepting `projectId` (TENT-05) |
| VIEWER writes data | Elevation of Privilege | `requireNotViewer(member)` on all 17 identified write mutations (INFR-03) |
| Guess-and-access company resource | Elevation of Privilege | `getCompanyMember` check at start of every company-scoped service function |
| Privilege escalation via invite | Elevation of Privilege | `requireCompanyAdmin` on `inviteMember`; invited role validated via Zod enum |

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Copy-paste getMember per service | Centralized permissions.js | Phase 1 removes 6 local copies |
| No refresh token rotation | Atomic delete + create in transaction | Closes OWASP session management gap |
| No DB indexes | @@index directives in schema | Required before sprint queries added in Phase 2 |

**Deprecated/outdated:**
- Local `getMember` / `requireMember` in service files: to be removed in INFR-01
- Hardcoded `7 * 24 * 60 * 60 * 1000` in `refreshTokenExpiresAt()`: replaced with `ms()` parse of `JWT_REFRESH_EXPIRES_IN`

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `sprintId` compound index deferred to Phase 2 (only add `@@index([projectId,status])` and `@@index([taskId])` and `@@index([userId])` now) | Architecture Patterns / Prisma Schema | If INFR-02 requires the compound index now, planner must add a stub `sprintId String?` field to Task in Phase 1 |
| A2 | `Company.slug` should be auto-derived from name at create time | Architecture Patterns / Pitfall 5 | If user wants manual slug control, API design changes |
| A3 | `ms` package is importable as a direct ESM import in the server context | Common Pitfalls / Pitfall 6 | If not importable, use regex fallback for duration parsing |
| A4 | Phase 1 does not need to add `scrumRole` to ProjectMember (that is Phase 2) | Phase Requirements | If planner wants to pre-stage the field, it can be added as nullable — but ROADMAP.md clearly assigns scrumRole to Phase 2 |

---

## Open Questions (RESOLVED)

1. **`@@index([sprintId, assigneeId, status])` on Task in Phase 1**
   - What we know: INFR-02 lists this index; `sprintId` field does not exist on Task yet
   - What's unclear: Does INFR-02 require adding `sprintId String?` to Task in Phase 1 (inert field now, used in Phase 2) to satisfy the index requirement?
   - Recommendation: Split — add the three indexes that can exist now (`projectId,status` on Task; `taskId` on TimeLog; `userId` on ProjectMember) in Phase 1. Add the compound `sprintId,assigneeId,status` index in Phase 2's Sprint migration alongside the `sprintId` field itself.
   - **RESOLVED: Deferred to Phase 2 alongside sprintId field — Plan 01-02 adds only the three indexes that can exist now (`@@index([projectId, status])` on Task, `@@index([taskId])` on TimeLog, `@@index([userId])` on ProjectMember).**

2. **`requireSameCompany` timing: enforce before or after companyId is broadly populated?**
   - What we know: Existing projects have `companyId = null` (field is nullable). The guard must handle null gracefully or all existing project access breaks.
   - What's unclear: Whether legacy (pre-company) projects should remain accessible to anyone, or should require explicit company assignment.
   - Recommendation: Guard allows access when `project.companyId IS NULL` (legacy projects). Document this as a migration consideration — once users start assigning companies, enforce strictly.
   - **RESOLVED: Guard allows null companyId (legacy projects pass through) — implemented in `requireSameCompany` with `if (!project.companyId) return`.**

3. **`TeamProject` join: does assigning a team to a project also grant its members ProjectMember entries?**
   - What we know: `TeamProject` records the assignment. `ProjectMember` controls access.
   - What's unclear: Whether team assignment should auto-create ProjectMember rows for all team members.
   - Recommendation: Auto-create ProjectMember rows with `role: MEMBER` on team-to-project assignment. Without this, team assignment is decorative. [ASSUMED — confirm with user]
   - **RESOLVED: Plan 01-05 upserts ProjectMember rows (role: MEMBER) for all team members inside the `assignToProject` transaction.**

---

## Sources

### Primary (HIGH confidence)
- Direct inspection: `server/src/modules/tasks/tasks.service.js` — confirmed getMember/requireMember signatures and all exported functions
- Direct inspection: `server/src/modules/bugs/bugs.service.js` — confirmed getMember pattern
- Direct inspection: `server/src/modules/checklists/checklists.service.js` — confirmed getMember pattern
- Direct inspection: `server/src/modules/labels/labels.service.js` — confirmed getMember + requireOwnerOrAdmin
- Direct inspection: `server/src/modules/projects/projects.service.js` — confirmed all 4 helpers
- Direct inspection: `server/src/modules/time-logs/time-logs.service.js` — confirmed getMember + stopTimer gap
- Direct inspection: `server/src/modules/auth/auth.service.js` — confirmed missing token deletion, hardcoded expiry
- Direct inspection: `server/prisma/schema.prisma` — confirmed zero `@@index` directives, all current models
- Direct inspection: `client/src/api/axios.js` — confirmed only `data.accessToken` stored on refresh (line 67)
- Direct inspection: `server/package.json`, `client/package.json` — confirmed installed packages, zero test framework
- Direct inspection: `.planning/config.json` — confirmed `nyquist_validation: true`

### Secondary (MEDIUM confidence)
- `.planning/research/ARCHITECTURE.md` — permissions.js design, Company/Team schema, data flow patterns [CITED: project document]
- `.planning/research/PITFALLS.md` — critical pitfall details and prevention strategies [CITED: project document]
- `.planning/research/SUMMARY.md` — phase structure, confirmed zero new packages for Phase 1 [CITED: project document]

### Tertiary (LOW confidence)
- `ms` package transitive availability [ASSUMED — requires runtime probe to confirm]

---

## Metadata

**Confidence breakdown:**
- Permissions consolidation (INFR-01, INFR-03): HIGH — exact code read from all 6 files
- Index migration (INFR-02): HIGH — schema read, zero indexes confirmed
- Refresh token fix (INFR-04): HIGH — auth.service.js and axios.js both read
- Company/Team schema design (TENT-01 to TENT-05): HIGH — ARCHITECTURE.md provides complete schema; aligns with existing Prisma patterns
- `ms` package availability: LOW — transitive dependency, not verified at runtime
- `slug` auto-generation approach: LOW — design choice not yet confirmed

**Research date:** 2026-04-17
**Valid until:** 2026-06-17 (stable stack — Prisma, Express, Zod patterns are stable)
