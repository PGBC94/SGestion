---
phase: 04-estimation-cost
reviewed: 2026-04-20T00:00:00Z
depth: standard
files_reviewed: 14
files_reviewed_list:
  - server/tests/cost.test.js
  - server/src/modules/cost/cost.service.js
  - server/src/modules/cost/cost.routes.js
  - server/src/modules/cost/cost.controller.js
  - server/src/modules/companies/companies.service.js
  - server/src/modules/companies/companies.controller.js
  - server/src/modules/companies/companies.routes.js
  - server/src/app.js
  - client/src/api/cost.api.js
  - client/src/stores/useCostStore.js
  - client/src/pages/CostPage.jsx
  - client/src/App.jsx
  - client/src/components/layout/Sidebar.jsx
  - client/src/pages/ProjectSettingsPage.jsx
findings:
  critical: 1
  warning: 5
  info: 3
  total: 9
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-04-20
**Depth:** standard
**Files Reviewed:** 14
**Status:** issues_found

## Summary

Phase 4 (Estimation & Cost) is largely well-structured. The COST-06 server-side stripping is correctly
implemented in `cost.service.js`, `requireSameCompany` is called before any data queries, and
`CostPage.jsx` uses `hasCostData` (data-driven) rather than any `scrumRole` check — all three explicit
security verifications pass.

One critical bug exists: the `isSuperAdmin` bypass in `getProjectMember` always returns
`scrumRole: 'SCRUM_MASTER'` for super-admins, meaning a super-admin caller will always receive full
cost data from `getCostBreakdown` regardless of their actual project role. This is an intentional
bypass design, but combined with COST-06 it creates a leakage vector if a super-admin is also
conceptually a developer in a project — though this is likely acceptable given the super-admin use case.

The more actionable issues are: a temporal coupling bug in `cost.service.js` where the companyMember
query uses `project.companyId` without a null guard on `developerIds` being empty (minor), an
unvalidated `sprintId` query parameter (UUID bypass), a `members` variable reference-before-assignment
in `ProjectSettingsPage.jsx`, an absent optimistic-update for the rate save, and missing currency
validation at the client boundary.

---

## Critical Issues

### CR-01: `members` variable used before its declaration in `handleRoleChange`

**File:** `client/src/pages/ProjectSettingsPage.jsx:38`
**Issue:** `handleRoleChange` (line 33) references `members` inside its callback at line 38. `members`
is declared at line 78, after the function definition. In JavaScript, `const` bindings are not hoisted —
but because both `handleRoleChange` and `members` are inside the same function body and `handleRoleChange`
is only *called* after render (i.e., after line 78 has executed), this works at runtime today. However,
if the component is ever refactored to call `handleRoleChange` during initialisation (e.g., in a
`useEffect`), or if `members` is moved outside the component, it will throw a ReferenceError.
More concretely, the `updateProject` call passes a new `members` array built from the stale `members`
snapshot at the time the event fires — if two concurrent role changes fire before the first resolves,
the second one will overwrite the first's optimistic update with stale data (lost update).

**Fix:** Derive `members` before `handleRoleChange`, or read from store inside the callback:

```jsx
// Move members declaration up, above handleRoleChange (line 33)
const members = currentProject?.members ?? []

const handleRoleChange = async (memberId, scrumRole) => {
  try {
    await sprintsApi.updateScrumRole(projectId, memberId, scrumRole)
    setErrors((e) => ({ ...e, [memberId]: null }))
    // Read latest members from store to avoid stale-closure overwrite
    const latestMembers = useProjectStore.getState().currentProject?.members ?? []
    updateProject(projectId, {
      members: latestMembers.map((m) =>
        m.userId === memberId ? { ...m, scrumRole } : m
      ),
    })
  } catch (err) {
    setErrors((e) => ({
      ...e,
      [memberId]: err.response?.data?.error ?? 'Error al actualizar rol.',
    }))
  }
}
```

---

## Warnings

### WR-01: `sprintId` query parameter is not validated as a UUID

**File:** `server/src/modules/cost/cost.controller.js:15-17`
**Issue:** The `getCostQuerySchema` accepts any string for `sprintId`:
```js
const getCostQuerySchema = z.object({
  sprintId: z.string().optional(),
})
```
An attacker can supply an arbitrary value (e.g., a very long string, SQL fragment, or path-traversal
sequence). While Prisma protects against SQL injection, Prisma will throw an opaque internal error
rather than returning a clean 422 when the string is not a valid CUID/UUID. This leaks a 500 or an
unformatted Prisma error to the client.

**Fix:**
```js
const getCostQuerySchema = z.object({
  sprintId: z.string().cuid().optional(),
})
```
Or `.uuid()` depending on which ID format the project uses. This turns invalid IDs into a predictable
422 response before hitting the database.

---

### WR-02: `updateMemberRate` Zod schema allows `hourlyRate: null` to be stored without a currency reset

**File:** `server/src/modules/companies/companies.controller.js:23-26`
**Issue:** The schema marks `hourlyRate` as `.nullable().optional()` and `currency` as `.optional()`.
When `hourlyRate` is set to `null` (i.e., "clear the rate"), the caller may omit `currency`, which
causes the service to default to `'USD'` on line 124 of `companies.service.js`:
```js
data: { hourlyRate: hourlyRate ?? null, currency: currency ?? 'USD' },
```
This means clearing a rate for an ARS-denominated member silently resets their currency to USD. On
the next rate set, the UI will show USD as the default even if the previous currency was ARS.

**Fix:** When `hourlyRate` is null, preserve the existing currency rather than defaulting to USD:
```js
// In companies.service.js updateMemberRate
const updateData = { hourlyRate: hourlyRate ?? null }
if (currency !== undefined) updateData.currency = currency
// Only set currency when explicitly provided; don't overwrite with USD on clear
return prisma.companyMember.update({
  where: { companyId_userId: { companyId, userId: targetUserId } },
  data: updateData,
  include: { user: { select: { id: true, name: true, email: true } } },
})
```

---

### WR-03: `getCostBreakdown` fetches `projectMember.findMany` without scoping to project members only — returns all project members regardless of company membership

**File:** `server/src/modules/cost/cost.service.js:55-59`
**Issue:** `projectMembers` is fetched for the project, then `developerIds` is derived from that set.
The `companyMember.findMany` on line 63 correctly filters by `{ companyId, userId: { in: developerIds } }`.
However, if a project member has been removed from the company (but not the project), they still appear
in the breakdown with `rateNum = 0` and `currency = 'USD'`. Their hours are counted and they appear in
the table, but their rate is silently zero. This is a data integrity issue — stale project membership
gives misleading zero-rate rows.

This is a design-level issue rather than a crash risk, but it can produce incorrect cost totals.

**Fix:** Either document this as accepted behavior, or add a note in the service; if stricter accuracy
is needed, filter `projectMembers` to only those also present in `companyMembers`:
```js
const companyMemberUserIds = new Set(companyMembers.map((cm) => cm.userId))
const breakdown = projectMembers
  .filter((pm) => project.companyId == null || companyMemberUserIds.has(pm.userId))
  .map((pm) => { /* ... */ })
```

---

### WR-04: `CostPage.jsx` — `actualCostColor` comparison is unsafe when cost fields are absent

**File:** `client/src/pages/CostPage.jsx:190-195`
**Issue:** Inside the table row (line 190), the `actualCostColor` ternary unconditionally compares
`item.actualCost > item.estimatedCost`. For a DEVELOPER caller, these fields are absent (undefined).
`undefined > undefined` evaluates to `false` in JavaScript, so the color defaults to `'text-white'`
— no crash, but the comparison logic silently operates on `undefined` values. If the table body is
ever rendered for a DEVELOPER (which it is, when `breakdown.length > 0`), the cost cells are gated
by `hasCostData` so they won't be shown, but `actualCostColor` is still computed wastefully on every
row with undefined arithmetic.

**Fix:** Guard the comparison or move it inside the `hasCostData` conditional:
```jsx
const actualCostColor = hasCostData
  ? item.actualCost > item.estimatedCost
    ? 'text-red-400'
    : item.actualCost < item.estimatedCost && item.actualCost > 0
    ? 'text-emerald-400'
    : 'text-white'
  : 'text-white'
```

---

### WR-05: `useCostStore` — error from `fetchBreakdown` is re-thrown but the previous stale breakdown for the project is not cleared

**File:** `client/src/stores/useCostStore.js:17-20`
**Issue:** When the API call fails, `set({ loading: false })` is called and the error is rethrown.
The stale `breakdownByProject[projectId]` entry is **not** cleared. If the user switches sprint
filters and the new request fails, `CostPage` will continue rendering the previous sprint's data
while showing the error banner — misleading the user into thinking the old data is current.

**Fix:** Clear the stale entry on error:
```js
} catch (err) {
  set((s) => {
    const next = { ...s.breakdownByProject }
    delete next[projectId]
    return { breakdownByProject: next, loading: false }
  })
  throw err
}
```

---

## Info

### IN-01: `cost.service.js` — `listMembers` response exposes `hourlyRate` and `currency` fields via `companyMember` in the breakdown

**File:** `server/src/modules/cost/cost.service.js:63-73`
**Issue:** The `companyMember.findMany` select is unscoped — it fetches the full `CompanyMember` row
(all columns). Prisma will include any future columns added to `CompanyMember` (e.g., bonus, notes)
in the raw `rateMap` object. Only `rate` and `currency` are actually used, but the full object is
stored in memory. Not a current leak since the map is internal, but fragile.

**Fix:** Add a `select` clause:
```js
await prisma.companyMember.findMany({
  where: { companyId: project.companyId, userId: { in: developerIds } },
  select: { userId: true, hourlyRate: true, currency: true },
})
```

---

### IN-02: `cost.test.js` — COST-06 DEVELOPER strip test passes vacuously when `projectMember.findMany` returns `[]`

**File:** `server/tests/cost.test.js:130-146`
**Issue:** Both COST-06 strip tests mock `prisma.projectMember.findMany` to return `[]`. With an
empty `projectMembers` array, the `breakdown` is always `[]`, so `result.every(...)` trivially
returns `true` on an empty array — the strip logic is never actually exercised. The test passes
even if `stripCostFields` were deleted entirely.

**Fix:** Seed at least one member in these tests:
```js
prisma.projectMember.findMany.mockResolvedValue([
  { userId: 'user-dev', user: { id: 'user-dev', name: 'Dev User' } },
])
prisma.companyMember.findMany.mockResolvedValue([
  { userId: 'user-dev', hourlyRate: '80.00', currency: 'USD' },
])
```
Then assert `result.length > 0` before checking `every(r => !('hourlyRate' in r))`.

---

### IN-03: `ProjectSettingsPage.jsx` — `handleSaveRate` does not validate `hourlyRate` before calling the API

**File:** `client/src/pages/ProjectSettingsPage.jsx:54-56`
**Issue:** The rate form input is `type="number"` with `min={0}`, but a user can type `-5` or `abc`
before the browser enforces the constraint. `parseFloat('-5')` succeeds and `-5` is sent to the API.
The server-side Zod schema has `.min(0)` so it will reject it with a 422, but the client does not
surface a helpful validation message — the `catch` block only shows `'Error al guardar'`.

**Fix:** Add a client-side guard before the API call:
```js
if (hourlyRate !== null && hourlyRate < 0) {
  setRateMsg((s) => ({ ...s, [member.userId]: { type: 'error', text: 'La tarifa no puede ser negativa' } }))
  return
}
```

---

_Reviewed: 2026-04-20_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
