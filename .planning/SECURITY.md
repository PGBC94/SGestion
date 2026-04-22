# Security Review — SGestion (pre-deploy)
Date: 2026-04-21
Reviewer: Claude (gsd-code-reviewer)
Scope: `server/src/` (all modules, middleware, lib), `client/src/` (auth flow, API layer, stores), `server/prisma/schema.prisma`

---

## Summary

| Severity | Count |
|----------|-------|
| CRITICAL | 4     |
| HIGH     | 3     |
| MEDIUM   | 3     |
| LOW/INFO | 3     |
| **Total**| **13**|

**Verdict: BLOCK** — Two critical issues (SEC-01 missing migrations, SEC-02 cross-project data leak) must be resolved before deploying. The codebase is architecturally sound but has specific gaps that will cause data loss or unauthorized data disclosure in production.

---

## Findings

---

### CRITICAL

---

#### SEC-01: Phase 3/4/5 schema changes have no migration files — production DB will not match schema

**File:** `server/prisma/migrations/` (directory)
**Issue:** The `schema.prisma` was updated in commits `feat(03-02)`, `feat(04-02)`, and `feat(05-02)` adding models `AcceptanceCriteria`, `DodTemplate`, `DodItem`, `TaskDodCompletion`, `SprintMetric`, and columns `hourlyRate`, `currency`, `firstReviewPassedAt`, `rejectionReason`, `committedAt`, `completedAt`, `storyPoints`. None of these changes have a corresponding `migration.sql` file in `server/prisma/migrations/`. The most recent migration is `20260418152224_add_sprint_model` (Phase 2).

`prisma migrate deploy` (Railway's deployment command) applies only the migration SQL files. It does not auto-apply `schema.prisma` changes. If the current schema was applied locally using `prisma db push`, the production DB has never received those tables and columns.

**Risk:** On deploy, every API call touching AC, DoD, cost, or analytics will fail with Prisma runtime errors (P2021 "table does not exist"). Data written to those tables in the dev DB is invisible to production. Sprint completion (`completeSprint`) will throw inside a transaction, potentially corrupting sprint state.

**Fix:** Generate migration files for all missing schema changes:
```bash
# From server/ directory
npx prisma migrate dev --name phase3_quality_gates
npx prisma migrate dev --name phase4_cost
npx prisma migrate dev --name phase5_sprint_metrics
```
Then verify the generated SQL matches the current `schema.prisma` state (especially the `one_active_sprint_per_project` partial unique index, which must be re-checked — it exists in `20260418152224` so it is present, but any new indexes from later phases must also appear). Commit the generated `.sql` files to version control.

---

#### SEC-02: `getCumulativeAnalytics` leaks cross-project Sprint metrics

**File:** `server/src/modules/analytics/analytics.service.js:266-270`
**Issue:** The Prisma query in `getCumulativeAnalytics` filters only by `userId` — it does not scope results to sprints belonging to `projectId`:

```js
return prisma.sprintMetric.findMany({
  where: { userId: targetUserId },   // NO projectId filter
  include: { sprint: { ... } },
  ...
})
```

A SCRUM_MASTER in Project A (Company X) can call `GET /api/projects/:projectA_id/analytics/cumulative?userId=:victim_id` and receive `SprintMetric` rows from every project the victim has ever participated in — including projects from different companies.

The authorization check verifies the *caller* is a member of `projectId` and that the *targetUser* is permitted (DEVELOPER self-only), but never verifies that the returned metrics actually belong to sprints within `projectId`.

**Risk:** Cross-company data disclosure. An attacker with any valid project membership can enumerate velocity, commitment rate, and quality rate for any user across all projects in the system.

**Fix:**
```js
return prisma.sprintMetric.findMany({
  where: {
    userId: targetUserId,
    sprint: { projectId },          // scope to this project's sprints only
  },
  include: { sprint: { select: { id: true, name: true, startDate: true, endDate: true } } },
  orderBy: { sprint: { startDate: 'asc' } },
})
```

---

#### SEC-03: Socket.IO `join:project` handler has no authorization — any authenticated user can join any project room

**File:** `server/src/index.js:36-39`
**Issue:** The `join:project` event handler joins the socket to a project room without verifying that the authenticated user is a member of that project:

```js
socket.on('join:project', (projectId) => {
  socket.join(`project:${projectId}`)   // no membership check
})
```

The Socket.IO middleware (lines 19-29) verifies the JWT signature, so unauthenticated connections are blocked. However, any authenticated user (regardless of company or project membership) can join any project room and receive real-time events emitted via `emitToProject()`. These events include `sprint:started`, `sprint:completed`, `review:submitted`, `acceptance:updated`, `dod:updated`, and `sprint:metricsSnapshotted` — all of which leak project activity to unauthorized observers.

**Risk:** Any registered user can subscribe to real-time events from any project, bypassing tenant isolation entirely for the WebSocket channel.

**Fix:** Validate project membership server-side before joining the room:
```js
socket.on('join:project', async (projectId) => {
  try {
    const member = await getProjectMember(projectId, socket.userId)
    if (!member) return   // silently reject unauthorized joins
    const project = await prisma.project.findUnique({ where: { id: projectId } })
    await requireSameCompany(project, socket.userId)
    socket.join(`project:${projectId}`)
  } catch {
    // do not join room — do not emit error details
  }
})
```
Import `getProjectMember`, `requireSameCompany`, and `prisma` into `index.js` or extract a dedicated helper.

---

#### SEC-04: `register` allows self-assignment of privileged `role` field

**File:** `server/src/modules/auth/auth.controller.js:8` and `server/src/modules/auth/auth.service.js:43`
**Issue:** The registration Zod schema accepts a `role` field (`ADMIN`, `MANAGER`, `DEVELOPER`, `QA`) and passes it directly to `prisma.user.create`:

```js
// auth.controller.js:8
role: z.enum(['ADMIN', 'MANAGER', 'DEVELOPER', 'QA']).optional(),

// auth.service.js:43
data: { email, password: hashed, name, ...(role && { role }) },
```

Any user can self-register with `role: "ADMIN"`. While `user.role` is not currently used in any authorization guard (guards use `projectMember.role`, `companyMember.role`, and `isSuperAdmin`), it is embedded in the JWT payload (`tokenPayload.role`) and returned in every `getMe` response. If any future guard checks `req.user.role`, this becomes an immediate privilege escalation.

**Risk:** Privilege escalation if `user.role` is referenced in future guards. Also inflates the JWT payload with a misleadingly named admin claim that external auditors or monitoring tools may misinterpret.

**Fix:** Strip the `role` field from the registration endpoint entirely. System roles should be assigned by an admin, not self-declared:
```js
// auth.controller.js — remove role from registerSchema
const registerSchema = z.object({
  email: z.string().email('Email inválido.'),
  password: z.string().min(8, 'Password debe tener al menos 8 caracteres.'),
  name: z.string().min(1, 'Nombre requerido.').max(100),
  // role: removed — system role is DEVELOPER by default, changed by admin only
})
```

---

### HIGH

---

#### SEC-05: No per-endpoint rate limiting on auth routes — brute-force login is rate-limited only by the global limiter

**File:** `server/src/app.js:39-46`, `server/src/modules/auth/auth.routes.js`
**Issue:** There is a single global rate limiter applied to all routes (100 requests per 15 minutes by default, but the dev `.env` sets `RATE_LIMIT_MAX=1000` per 60 seconds). The auth routes (`POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/refresh`) share this global budget with all other endpoints. A brute-force attack on `/login` consumes only 1 of 100 (or 1000) global tokens per attempt and is not subject to IP-based or account-based lockout.

The dev environment value (`RATE_LIMIT_MAX=1000` per 60s) is extremely permissive and will trivially allow brute-force attacks if accidentally deployed to production.

**Risk:** Account takeover via password brute-force. The 8-character minimum password combined with no per-endpoint limit makes this exploitable.

**Fix:** Add a dedicated stricter limiter for auth endpoints:
```js
// server/src/app.js
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 20,                      // max 20 attempts per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de autenticación. Intenta en 15 minutos.' },
})

// Apply before global limiter, auth routes only
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/auth/refresh', authLimiter)
```

---

#### SEC-06: `assertDodAcClear` in `updateTask` and `updateStatus` has no transaction — TOCTOU race condition allows DONE bypass

**File:** `server/src/modules/tasks/tasks.service.js:138` and `server/src/modules/tasks/tasks.service.js:177`
**Issue:** Both `updateTask` (line 138) and `updateStatus` (line 177) call `assertDodAcClear(taskId)` without a Prisma transaction. The check and the subsequent `prisma.task.update` are two separate DB operations:

```js
// updateTask (line 137-139)
if (data.status === 'DONE') {
  await assertDodAcClear(taskId)   // read AC/DoD state
}
return prisma.task.update(...)     // separate write — no atomicity
```

Between the check and the write, a concurrent request could mark all AC as `passed: false` or toggle DoD items, then this request completes with `status: DONE` despite failing items. `reorderTasks` correctly wraps both operations in `prisma.$transaction`, but the other two code paths do not.

**Risk:** Quality gate bypass in concurrent usage. A developer and a Product Owner operating simultaneously can exploit this to move a task to DONE while AC are failing. This corrupts the `firstReviewPassedAt` analytics baseline and defeats the core product differentiator.

**Fix:** Wrap each of the two affected paths in a transaction:
```js
// updateTask
if (data.status === 'DONE') {
  return prisma.$transaction(async (tx) => {
    await assertDodAcClear(taskId, tx)
    return tx.task.update({ where: { id: taskId }, data, include: { ... } })
  })
}

// updateStatus
if (status === 'DONE') {
  return prisma.$transaction(async (tx) => {
    await assertDodAcClear(taskId, tx)
    return tx.task.update({ where: { id: taskId }, data: { status } })
  })
}
```

---

#### SEC-07: `isSuperAdmin` claim dropped from access token on refresh — JWT payload is inconsistent

**File:** `server/src/modules/auth/auth.service.js:116`
**Issue:** On initial login/register, the access token payload includes `{ sub, role, isSuperAdmin }`. On token refresh, line 116 constructs the new payload as `{ sub: payload.sub, role: payload.role }` — `isSuperAdmin` is silently dropped:

```js
const tokenPayload = { sub: payload.sub, role: payload.role }  // isSuperAdmin missing
```

The permissions system correctly re-queries the DB for `isSuperAdmin` status on each guard check (permissions.js:7), so this does not create an exploitable bypass. However, any client-side code or third-party middleware that reads `isSuperAdmin` from the JWT payload (a common pattern) will see `undefined` after the first refresh cycle, potentially causing unexpected UI behavior or guard failures in future code.

**Risk:** Low current impact; high future risk if any guard starts reading `isSuperAdmin` from JWT claims instead of the DB. JWT payload inconsistency is also a compliance concern.

**Fix:**
```js
// auth.service.js:116 — include isSuperAdmin from stored token or re-fetch
const user = await tx.refreshToken.findUnique({ ... })
const freshUser = await tx.user.findUnique({
  where: { id: payload.sub },
  select: { role: true, isSuperAdmin: true },
})
const tokenPayload = {
  sub: payload.sub,
  role: freshUser.role,
  isSuperAdmin: freshUser.isSuperAdmin,
}
```
Alternatively, always re-read from DB on refresh (which also handles cases where a user's role changes before refresh).

---

### MEDIUM

---

#### SEC-08: `getProjectTimeLogs` returns all team member time logs to any project member — no DEVELOPER self-only restriction

**File:** `server/src/modules/time-logs/time-logs.service.js:163-182`
**Issue:** `getProjectTimeLogs` returns time logs for all users in the project without filtering by the caller's role. A DEVELOPER can call `GET /api/projects/:projectId/time-logs` and see the detailed `startedAt`/`endedAt` records of every other team member. Time log data can reveal working hours, session patterns, and productivity details that should be restricted.

There is no equivalent to the analytics DEVELOPER gate (which filters to own rows only). The cost endpoint correctly strips hourly rate data for DEVELOPERs (COST-06) but doesn't address the raw time data exposure.

**Risk:** Privacy leak — DEVELOPERs can enumerate precise work timestamps and task associations for every other developer on the project.

**Fix:** Add a DEVELOPER role gate consistent with the analytics model:
```js
// In getProjectTimeLogs, after the member check:
const where = { task: { projectId }, ... }
if (member.scrumRole === 'DEVELOPER') {
  where.userId = userId   // DEVELOPER sees only own logs
}
```

---

#### SEC-09: `reorderTasks` validates membership per-project but tasks from multiple projects can be mixed in one request — cross-project task manipulation

**File:** `server/src/modules/tasks/tasks.service.js:186-229`
**Issue:** `reorderTasks` accepts an array of task IDs that may span multiple projects. It validates that the caller has membership in each of those projects. However, this means a user who is a member of both Project A and Project B can submit a single reorder request that modifies tasks in both projects simultaneously — including setting `status: 'DONE'` on tasks from projects where they may have only VIEWER-level Scrum role.

The Scrum role check (`requireNotViewer(member)`) is correct per project, but the combined transaction does not verify that each task's destination status is compatible with the caller's *Scrum* role in that specific project. A DEVELOPER in Project B (VIEWER in Project A) cannot bypass `requireNotViewer` since it's checked per project — but the batch operation creates ambiguity that is difficult to audit.

**Risk:** Operational confusion that could lead to incorrect authorization assumptions; no direct bypass today, but the multi-project batch reorder is an unusual attack surface.

**Fix:** Restrict `reorderTasks` to tasks belonging to a single project per call:
```js
if (projectIds.length > 1) {
  const err = new Error('No se pueden reordenar tareas de múltiples proyectos en una sola operación.')
  err.status = 400
  throw err
}
```

---

#### SEC-10: Rate limit window is extremely permissive in dev `.env` and could reach production

**File:** `server/.env` (not committed to git, but present on disk)
**Issue:** The local `server/.env` file sets `RATE_LIMIT_MAX=1000` per 60-second window. The production `.env.example` documents `RATE_LIMIT_MAX=100` per 15 minutes (900,000 ms). If the Railway deployment accidentally inherits or copies local env values, the rate limiting is effectively disabled (1000 req/min is higher than any normal client load).

**Risk:** Brute-force and DoS attacks succeed if these values reach production.

**Fix:** Set `RATE_LIMIT_MAX` explicitly in Railway's environment variable panel to `100` and `RATE_LIMIT_WINDOW_MS` to `900000`. Add a comment in `.env.example` and Railway deployment notes that these defaults are security-sensitive. Consider failing startup with an error if `NODE_ENV=production` and `RATE_LIMIT_MAX > 200`.

---

### LOW / INFO

---

#### SEC-11: `server/.env` with real credentials on disk (not committed but present)

**File:** `server/.env` (line 2, 6, 8)
**Issue:** The `server/.env` file contains a real PostgreSQL password (`Lolo.3.774.460`), a real JWT_SECRET, and a real JWT_REFRESH_SECRET. The file is correctly gitignored and has not been committed to version control. However, it is present on the developer's machine and may be included in deployment packages, Docker images, or inadvertently sent to support channels.

**Risk:** Credential exposure if `.env` is included in a production artifact or shared outside the repo. The database password appears to be a personal local instance password — low risk today, higher risk if the same password is reused on Railway.

**Fix:** Rotate the PostgreSQL password and JWT secrets before production deployment. Store Railway credentials exclusively in the Railway dashboard environment variables panel. Never copy `.env` to server; use Railway's secret injection instead.

---

#### SEC-12: `assigneeId` in `createTask` and `updateTask` accepts any string UUID without validating the assignee is a project member

**File:** `server/src/modules/tasks/tasks.controller.js:10` and `tasks.service.js:54-78`
**Issue:** The `createTaskSchema` and `updateTaskSchema` accept `assigneeId: z.string().optional()`. The service does not verify that the provided `assigneeId` is a member of the task's project. A user can assign a task to any user ID in the system — including users from different companies.

**Risk:** Tasks can be assigned to users outside the project or company. In `getTask`, the assigned user's name and avatar are included in the response, which leaks user existence and identity across tenants. No direct privilege escalation, but information disclosure.

**Fix:** In `createTask` and `updateTask`, when `assigneeId` is provided, verify the assignee is a project member:
```js
if (data.assigneeId) {
  const assigneeMember = await getProjectMember(projectId, data.assigneeId)
  if (!assigneeMember) {
    const err = new Error('El usuario asignado no es miembro de este proyecto.')
    err.status = 400
    throw err
  }
}
```

---

#### SEC-13: `storyPoints` field not in `updateTask` Zod schema — story point locking is unreachable via PATCH /tasks/:id

**File:** `server/src/modules/tasks/tasks.controller.js:15` and `tasks.service.js:123-135`
**Issue:** `storyPoints` is not present in `createTaskSchema` or `updateTaskSchema`. Zod strips unknown fields by default, so `storyPoints` is never passed to `updateTask`. The sprint-active locking guard at `tasks.service.js:123-135` is dead code — it can never be triggered.

There is no API path to set `storyPoints` on a task post-creation (the backlog `moveToSprint` endpoint does not accept points; no dedicated endpoint exists).

**Risk:** The story point locking protection (preventing DEVELOPER edits during an active sprint) is silently bypassed because the field cannot be sent at all. Not an immediate security concern, but the guard is non-functional. If `storyPoints` is later added to the schema without also re-evaluating the guard, the locking behavior may not be what is expected.

**Fix:** Add `storyPoints` to the Zod schema when it is intended to be mutable:
```js
const updateTaskSchema = createTaskSchema.extend({
  storyPoints: z.number().int().min(0).max(200).optional(),
}).partial()
```
The existing `tasks.service.js:123-135` guard will then function correctly.

---

## Checklist: Specification-Required Security Controls

| Control | Status | Evidence |
|---------|--------|---------|
| INFR-04: Refresh token rotation inside `prisma.$transaction` | PASS | `auth.service.js:103-129` — delete + create inside transaction |
| No inline `getMember`/`requireMember` copies outside `lib/permissions.js` | PASS | Grep returns zero results |
| `requireSameCompany` on every service accepting `projectId` | PASS | All 13 project-scoped services verified |
| QUAL-04: `assertDodAcClear` in all 3 DONE code paths | PASS (with caveat) | All 3 paths call it; SEC-06 flags the non-transactional race |
| QUAL-03: DoD snapshot inside `startSprint` transaction | PASS | `sprints.service.js:118-149` |
| ANLT-05: `snapshotSprintMetrics` inside `completeSprint` transaction | PASS | `sprints.service.js:179-194` — `snapshotSprintMetrics` called on line 188 inside `$transaction` |
| COST-06: Cost fields stripped server-side for DEVELOPER role | PASS | `cost.service.js:101-103` |
| DEVELOPER role sees only own analytics row | PASS | `analytics.service.js:239-241` |
| SPRT-02: Partial unique index for active sprint | PASS | `20260418152224_add_sprint_model/migration.sql:38-40` |
| bcrypt with SALT_ROUNDS=12 | PASS | `auth.service.js:5` |
| No hardcoded secrets in source | PASS | All secrets via `env.js` / `process.env` |
| `.env` files gitignored | PASS | `.gitignore:7` |
| helmet security headers | PASS | `app.js:26` |
| CORS restricted to `CLIENT_URL` | PASS | `app.js:29-36` |
| JWT minimum 32-char secret enforced | PASS | `config/env.js:10-15` |
| No `eval`, no `innerHTML`, no `$queryRaw` | PASS | Grep returns zero results |
| Injection: all queries via Prisma parameterized API | PASS | No raw SQL interpolation found |

---

## Verdict

**BLOCK**

Four critical issues must be resolved before production deployment:

1. **SEC-01** (CRITICAL): Phase 3/4/5 tables do not exist in production — deploy will cause 500 errors on all quality gate and analytics endpoints.
2. **SEC-02** (CRITICAL): `getCumulativeAnalytics` leaks metrics from other companies — one-line Prisma query fix.
3. **SEC-03** (CRITICAL): Socket.IO rooms have no membership guard — any authenticated user can spy on any project's real-time events.
4. **SEC-04** (CRITICAL): Users can self-assign `role: "ADMIN"` at registration — remove `role` from the registration schema.

Items SEC-05 through SEC-13 should be addressed before general availability but are not hard blockers for a controlled private beta where the user population is trusted.

---

*Reviewed: 2026-04-21*
*Reviewer: Claude (gsd-code-reviewer)*
*Depth: deep*
