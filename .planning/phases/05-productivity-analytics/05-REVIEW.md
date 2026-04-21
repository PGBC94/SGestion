---
phase: 05-productivity-analytics
reviewed: 2026-04-20T00:00:00Z
depth: standard
files_reviewed: 17
files_reviewed_list:
  - client/package.json
  - client/src/App.jsx
  - client/src/api/analytics.api.js
  - client/src/api/timeLogs.api.js
  - client/src/components/layout/Sidebar.jsx
  - client/src/pages/AnalyticsPage.jsx
  - client/src/stores/useAnalyticsStore.js
  - server/prisma/schema.prisma
  - server/src/app.js
  - server/src/modules/analytics/analytics.controller.js
  - server/src/modules/analytics/analytics.routes.js
  - server/src/modules/analytics/analytics.service.js
  - server/src/modules/sprints/sprints.service.js
  - server/src/modules/time-logs/time-logs.controller.js
  - server/src/modules/time-logs/time-logs.service.js
  - server/tests/analytics.test.js
  - server/tests/sprints.test.js
findings:
  critical: 2
  warning: 3
  info: 2
  total: 7
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-04-20T00:00:00Z
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

Phase 5 delivers the analytics snapshot architecture, per-developer metrics endpoint, and the AnalyticsPage chart. The architecture is well-structured: `snapshotSprintMetrics` correctly uses `tx.task.groupBy` throughout, is wired inside `prisma.$transaction` in `completeSprint` (ANLT-05 satisfied), and the DEVELOPER role gate is server-enforced with no client-side `scrumRole` checks present. `requireSameCompany` is correctly placed as the first guard in both service endpoints.

Two critical bugs were found. First, the service function `getSprintAnalytics` always throws 404 when `sprintId` is `null`, which is the "all sprints" option that the UI offers and the client deliberately sends. Second, the COMPLETED sprint path returns a nested `user` object from the Prisma include but the client reads `row.name` as a flat field — developer names are silently lost for every completed sprint in the table and chart. Three additional warnings cover unvalidated date inputs, a ghost `reviewedCount` field check in the UI, and a placeholder test that provides no regression protection.

---

## Critical Issues

### CR-01: `getSprintAnalytics` crashes with 404 when `sprintId` is `null` ("all sprints" selector)

**File:** `server/src/modules/analytics/analytics.service.js:125`

**Issue:** The client UI allows selecting "Todos los sprints" (`value=""`), which the store passes as `sprintId = null`. The controller passes `query.sprintId ?? null` to the service. Inside the service, `prisma.sprint.findUnique({ where: { id: null } })` returns `null`, and the guard on line 126 immediately throws a 404. The entire "all sprints" aggregate view is permanently broken — the UI will always show the error banner when no sprint is selected.

**Fix:** Branch on `sprintId` being `null` before attempting the lookup. When null, aggregate across all sprints in the project:

```js
// analytics.service.js — getSprintAnalytics, after requireProjectMember line 123

if (!sprintId) {
  // Return aggregate across all completed sprints for the project
  const allRows = await prisma.sprintMetric.findMany({
    where: { sprint: { projectId } },
    include: { user: { select: { id: true, name: true, email: true } } },
  })
  // Flatten per-developer across sprints
  const byUser = {}
  for (const row of allRows) {
    if (!byUser[row.userId]) {
      byUser[row.userId] = { userId: row.userId, name: row.user.name, velocity: 0, committed: 0 }
    }
    byUser[row.userId].velocity += row.velocity
    byUser[row.userId].committed += row.committed
  }
  let results = Object.values(byUser)
  if (member.scrumRole === 'DEVELOPER') {
    results = results.filter((r) => r.userId === userId)
  }
  return results
}

// existing: const sprint = await prisma.sprint.findUnique(...)
```

---

### CR-02: COMPLETED sprint response shape is `{ user: { name } }` but client reads `row.name` (flat)

**File:** `server/src/modules/analytics/analytics.service.js:136-139` / `client/src/pages/AnalyticsPage.jsx:73,178,180`

**Issue:** When `sprint.status === 'COMPLETED'`, the service returns raw `SprintMetric` records via:

```js
prisma.sprintMetric.findMany({
  where: { sprintId },
  include: { user: { select: { id: true, name: true, email: true } } },
})
```

The resulting objects have shape `{ userId, velocity, committed, qualityRate, commitmentRate, user: { id, name, email } }`. The `name` field is nested under `user`, not at the root. The ACTIVE/PLANNING live-computation path (line 208-223) builds a flat object with `name` at the root. The client reads `row.name` (lines 73, 178, 180). For every completed sprint, `row.name` is `undefined`, the fallback `row.userId` renders the cuid string as the developer name, and the chart X-axis label also shows the cuid.

**Fix:** Normalize the COMPLETED path to match the ACTIVE path's flat shape before returning:

```js
// analytics.service.js — inside the `if (sprint.status === 'COMPLETED')` block
const raw = await prisma.sprintMetric.findMany({
  where: { sprintId },
  include: { user: { select: { id: true, name: true, email: true } } },
})
allRows = raw.map((r) => ({
  userId: r.userId,
  name: r.user?.name ?? null,
  email: r.user?.email ?? null,
  velocity: r.velocity,
  committed: r.committed,
  commitmentRate: r.commitmentRate,
  qualityRate: r.qualityRate,
}))
```

---

## Warnings

### WR-01: `dateFrom` / `dateTo` query params passed to `new Date()` without validation

**File:** `server/src/modules/time-logs/time-logs.service.js:173-174`

**Issue:** `getProjectTimeLogs` receives `dateFrom` and `dateTo` as raw strings from `req.query`. They are passed directly to `new Date(dateFrom)` and `new Date(dateTo)` without validation. `new Date("garbage")` produces `Invalid Date`, which Prisma will serialize and likely throw a Prisma client error (uncaught at the service level, leaks a 500). A user can cause internal errors or unexpected query behavior with any non-ISO string (e.g., `?dateFrom=DROP TABLE`).

**Fix:** Validate in the controller before passing to the service. Add a Zod schema:

```js
// time-logs.controller.js — getProjectTimeLogs
const projectTimeLogsQuerySchema = z.object({
  dateFrom: z.string().datetime({ offset: true }).optional(),
  dateTo: z.string().datetime({ offset: true }).optional(),
})

export async function getProjectTimeLogs(req, res, next) {
  try {
    const { dateFrom, dateTo } = validate(projectTimeLogsQuerySchema, req.query)
    const logs = await timeLogsService.getProjectTimeLogs(
      req.params.projectId,
      req.user.sub,
      { dateFrom, dateTo }
    )
    res.json(logs)
  } catch (err) {
    next(err)
  }
}
```

---

### WR-02: `row.reviewedCount` checked in `AnalyticsPage` but never present in API response

**File:** `client/src/pages/AnalyticsPage.jsx:188`

**Issue:** The quality rate cell renders `'—'` when `row.reviewedCount === 0`:

```js
{row.qualityRate == null || row.reviewedCount === 0
  ? '—'
  : `${(row.qualityRate * 100).toFixed(1)}%`}
```

Neither the COMPLETED path (`SprintMetric` model fields: `velocity`, `committed`, `qualityRate`, `commitmentRate`) nor the ACTIVE live-computation path returns a `reviewedCount` field. `row.reviewedCount` is always `undefined`, which is falsy but not `=== 0`, so the condition evaluates incorrectly. A developer with 0 reviewed tasks will have `qualityRate = 0` (from the snapshot or live math), and the UI will display `0.0%` instead of `—`. This produces misleading output for developers who were never submitted for review.

**Fix:** The service should include `reviewedCount` in the response, or the client should check `qualityRate === 0` with an explicit denominator. The cleanest fix is to add `reviewedCount` to the service output:

In `analytics.service.js`, add `reviewedCount: reviewedMap[uid] ?? 0` to the flat row object in both the ACTIVE path and the normalized COMPLETED path (requires storing it in `SprintMetric` or deriving it at read time). A short-term client-only fix:

```js
// AnalyticsPage.jsx line 188 — replace with:
{row.qualityRate == null
  ? '—'
  : `${(row.qualityRate * 100).toFixed(1)}%`}
```

This at least removes the ghost field check. The underlying `qualityRate = 0` ambiguity should be solved server-side in a follow-up.

---

### WR-03: `ANLT-05` integration test is a permanent no-op placeholder

**File:** `server/tests/sprints.test.js:142-152`

**Issue:** The test titled "ANLT-05: completeSprint calls snapshotSprintMetrics inside transaction" contains only `expect(true).toBe(true)` with a comment that Wave 2 will replace it. The test now passes trivially regardless of whether `snapshotSprintMetrics` is actually wired inside the transaction. Since `completeSprint` is already implemented (the Wave 2 code exists), this placeholder provides zero regression protection for one of the most important invariants in the system (ANLT-05 critical constraint from CLAUDE.md).

**Fix:** Replace the placeholder with an assertion that `snapshotSprintMetrics` is called with the `tx` object, not `prisma`:

```js
it('invokes snapshotSprintMetrics inside the prisma.$transaction callback', async () => {
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'ACTIVE' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'OWNER' })

  let capturedTx = null
  prisma.$transaction.mockImplementation(async (fn) => {
    const tx = {
      sprint: { update: vi.fn().mockResolvedValue({ id: 'sprint-1', status: 'COMPLETED' }) },
      task: { updateMany: vi.fn().mockResolvedValue({ count: 0 }), groupBy: vi.fn().mockResolvedValue([]) },
      sprintMetric: { createMany: vi.fn().mockResolvedValue({ count: 0 }) },
    }
    capturedTx = tx
    return fn(tx)
  })

  await completeSprint('sprint-1', 'user-1')

  // groupBy on tx (not prisma) confirms snapshot ran inside transaction
  expect(capturedTx.task.groupBy).toHaveBeenCalled()
})
```

---

## Info

### IN-01: `getSprintAnalytics` has no null-safety for `sprintId` before Prisma call

**File:** `server/src/modules/analytics/analytics.service.js:125`

This is captured in CR-01. Noted here for completeness: the missing null guard is both a crash bug and a missing feature — the function was never designed to handle `null` gracefully, but the UI and API contract both permit it.

---

### IN-02: `getCumulativeAnalytics` client API function signature exposes `userId` directly

**File:** `client/src/api/analytics.api.js:8-9`

**Issue:** `getCumulativeAnalytics(projectId, userId)` passes `userId` as a query param. For a DEVELOPER caller, the server already enforces they can only see their own data (correct). However the function signature allows any caller to pass any `userId`, and the client store has no current consumer — but when one is added in Phase 6, it is easy to accidentally pass the wrong user's id. This is an information-disclosure risk if the server guard is ever weakened.

**Suggestion:** When Phase 6 adds a consumer, consider omitting `userId` from the client call and having the server resolve it from the JWT for DEVELOPER callers, only accepting an explicit `userId` from SCRUM_MASTER/PRODUCT_OWNER roles. For now this is a low-priority design note.

---

_Reviewed: 2026-04-20T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
