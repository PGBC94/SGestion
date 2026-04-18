---
phase: 01-foundation
reviewed: 2026-04-18T00:00:00Z
depth: standard
files_reviewed: 6
files_reviewed_list:
  - server/src/modules/companies/companies.service.js
  - server/src/modules/teams/teams.service.js
  - server/src/modules/time-logs/time-logs.service.js
  - server/tests/companies.test.js
  - server/tests/teams.test.js
  - server/tests/tenant-isolation.test.js
findings:
  critical: 1
  warning: 3
  info: 2
  total: 6
status: issues_found
---

# Phase 1: Code Review Report (Plan 07 — Gap Closure)

**Reviewed:** 2026-04-18
**Depth:** standard
**Files Reviewed:** 6 (plan 07 gap-closure files only)
**Status:** issues_found

> **Scope note:** This review targets the six files modified in plan 07. The three original BLOCKER findings (CR-01, CR-02, CR-03) from the prior review have each been addressed. New issues identified below.

## Summary

All three security blockers from the previous review have been resolved. The cross-company guard in `assignToProject` (CR-01) is correct and sound. The OWNER deletion protection in `removeMember` (CR-02) is implemented but carries a new edge case: an OWNER is now also blocked from removing themselves, making it impossible to transfer or relinquish ownership without deleting the company. The ownership checks in `updateLog` and `deleteLog` (CR-03) are correct, but `updateLog` introduces a new critical vulnerability: the caller-supplied `data` object is spread directly into the Prisma update without field filtering, allowing any project member to overwrite `userId`, `taskId`, or other protected fields on a time log they own.

Test coverage for the three BLOCKER paths now has real assertions and passes. The majority of the TENT-* suites remain TODO stubs.

---

## Critical Issues

### CR-04: Unfiltered Data Spread in updateLog Allows Field Injection

**File:** `server/src/modules/time-logs/time-logs.service.js:115`
**Issue:** `updateLog` receives a `data` object from the controller and spreads it directly into the Prisma `update` call via `const updateData = { ...data }`. The ownership check on line 108 only verifies that the authenticated user owns the log — it does not restrict which fields can be updated. A user who owns a time log can send `{ "userId": "victim-id" }` in the request body to reassign the log to another user, or `{ "taskId": "other-task-id" }` to move the log to a task in a different project. Neither the controller nor the service validates or strips protected fields before the database write. This bypasses the CR-03 ownership fix for the reassignment vector.

**Fix — whitelist allowed fields before the Prisma update:**
```js
export async function updateLog(logId, userId, data) {
  // ... existing log fetch, auth, and ownership checks unchanged ...

  // Whitelist: only allow mutable time fields
  const allowed = ['startedAt', 'endedAt', 'description']
  const updateData = {}
  for (const key of allowed) {
    if (key in data) updateData[key] = data[key]
  }

  // Recalculate duration if dates changed
  if (data.startedAt || data.endedAt) {
    const start = data.startedAt ? new Date(data.startedAt) : log.startedAt
    const end   = data.endedAt   ? new Date(data.endedAt)   : log.endedAt
    if (start && end) {
      updateData.durationMinutes = Math.round((end - start) / 60000)
    }
  }

  return prisma.timeLog.update({
    where: { id: logId },
    data: updateData,
    include: { user: { select: { id: true, name: true, avatar: true } } },
  })
}
```

---

## Warnings

### WR-05: OWNER Cannot Remove Themselves — No Ownership Transfer Path

**File:** `server/src/modules/companies/companies.service.js:84-88`
**Issue:** The CR-02 fix correctly prevents an ADMIN from removing the OWNER. However, the guard uses `target.role === 'OWNER'` unconditionally, meaning an OWNER calling `removeMember` against themselves is also blocked (since their own membership row also has `role === 'OWNER'`). There is no ownership-transfer mechanism in scope. The practical effect is that an OWNER is permanently bound to a company — they can only escape by deleting the company entirely. This is a logic gap, not a security risk, but it will produce a confusing 400 error if an OWNER tries to leave a company.

**Fix — allow self-removal only when caller is the OWNER targeting themselves, or implement a `transferOwnership` endpoint:**
```js
if (target.role === 'OWNER') {
  // An owner removing themselves is only valid if they are the caller
  // and the company has no other OWNER (transfer not yet supported).
  // For now, block unconditionally and document the limitation.
  const err = new Error('No puedes eliminar al propietario de la empresa. Transfiere la propiedad primero.')
  err.status = 400
  throw err
}
```
The guard text is already correct. The issue is documenting that owner self-removal is intentionally blocked until a transfer flow exists — and ensuring the controller returns a clear error message so the client can display it.

---

### WR-06: Negative durationMinutes Accepted When endedAt < startedAt in updateLog

**File:** `server/src/modules/time-logs/time-logs.service.js:116-122`
**Issue:** When a caller updates a time log with `startedAt` and/or `endedAt`, the service recalculates `durationMinutes` via `Math.round((end - start) / 60000)`. There is no validation that `end > start`. Submitting `{ startedAt: "2026-04-18T10:00:00Z", endedAt: "2026-04-18T09:00:00Z" }` will write `durationMinutes = -60` to the database. The `getTotalTime` aggregate sums all `durationMinutes` for a task; a negative entry will silently corrupt the total. Phase 5 analytics will inherit this corruption.

**Fix — add a bounds check after computing duration:**
```js
if (start && end) {
  const durationMinutes = Math.round((end - start) / 60000)
  if (durationMinutes < 0) {
    const err = new Error('La fecha de fin debe ser posterior a la fecha de inicio.')
    err.status = 400
    throw err
  }
  updateData.durationMinutes = durationMinutes
}
```

---

### WR-07: Remaining TODO Stubs in Test Suites Leave Critical Paths Untested by CI

**Files:** `server/tests/companies.test.js:14-42`, `server/tests/teams.test.js:15-27`, `server/tests/teams.test.js:44-49`
**Issue:** The three BLOCKER-specific tests now have real assertions (CR-01, CR-02, CR-03 paths). However, 10 test cases across the three files are still `expect(true).toBe(true)` stubs that pass by construction:
- `TENT-01`: createCompany atomicity and getUserCompanies (2 stubs)
- `TENT-02`: inviteMember authorization, 404, 403, 409 paths (4 stubs)
- `TENT-03`: createTeam and addTeamMember validation (2 stubs)
- `TENT-04`: assignToProject auto-provisioning and upsert role-preservation (2 stubs)

These paths include the invite-member authorization check (which gates company growth) and the upsert role-preservation behavior in `assignToProject` (which protects existing OWNER/ADMIN project roles from being silently downgraded to MEMBER on team assignment). CI will not catch regressions in these paths.

**Fix:** Implement stubs using the mocking pattern established in the CR-01/02/03 tests. Priority:
1. `TENT-02` inviteMember 403 (MEMBER caller should be rejected)
2. `TENT-04` upsert no-downgrade (assign a team when an OWNER already exists in project — verify their role is unchanged)
3. `TENT-01` createCompany transaction (verify both company and OWNER membership rows)

---

## Info

### IN-04: CR-01 Fix — Cross-Company Guard Is Sound

**File:** `server/src/modules/teams/teams.service.js:85-95`
**Note:** The fix correctly fetches the project before entering the transaction and compares `project.companyId !== team.companyId`. The 403 is thrown before any DB write. The `tenant-isolation.test.js` and `teams.test.js` tests both exercise this path with real assertions. No bypass vectors found: the team lookup uses `include: { members: true }` so the same DB round-trip that proves team identity also loads members for the subsequent upsert. Confirmed clean.

---

### IN-05: CR-03 Fix — Ownership Checks in updateLog/deleteLog Are Sound

**File:** `server/src/modules/time-logs/time-logs.service.js:108-112, 146-150`
**Note:** Both `updateLog` and `deleteLog` now perform: (1) tenant isolation via `requireSameCompany`, (2) project membership via `requireProjectMember`, (3) VIEWER exclusion via `requireNotViewer`, (4) log ownership via `log.userId !== userId`. The ordering is correct — the user must be a valid project member before the ownership check, preventing information leakage (a non-member gets a 403 from step 2, not a 403 from step 4 which would confirm the log exists). The `tenant-isolation.test.js` tests exercise both 403 paths. The unfiltered spread issue (CR-04 above) is a separate concern from the ownership check itself.

---

_Reviewed: 2026-04-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
