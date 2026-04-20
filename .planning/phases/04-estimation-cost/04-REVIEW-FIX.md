---
phase: 04-estimation-cost
fixed_at: 2026-04-20T00:00:00Z
review_path: .planning/phases/04-estimation-cost/04-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-04-20
**Source review:** .planning/phases/04-estimation-cost/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (CR-01, WR-01 through WR-05)
- Fixed: 6
- Skipped: 0

## Fixed Issues

### CR-01: `members` variable used before its declaration in `handleRoleChange`

**Files modified:** `client/src/pages/ProjectSettingsPage.jsx`
**Commit:** 24b9170
**Applied fix:** Moved the `const members = currentProject?.members ?? []` declaration to line 33 (above `handleRoleChange`), removed the duplicate declaration that was after `handleSaveRate`. Also changed the update inside `handleRoleChange` to read from `useProjectStore.getState().currentProject?.members` to avoid the stale-closure lost-update race.

---

### WR-01: `sprintId` query parameter is not validated as a UUID

**Files modified:** `server/src/modules/cost/cost.controller.js`
**Commit:** 2ca9eba
**Applied fix:** Changed `z.string().optional()` to `z.string().cuid().optional()` in `getCostQuerySchema`. Invalid IDs now return a clean 422 validation error instead of an opaque Prisma 500.

---

### WR-02: `updateMemberRate` silently resets currency to USD when `hourlyRate` is cleared

**Files modified:** `server/src/modules/companies/companies.service.js`
**Commit:** 5194640
**Applied fix:** Replaced the unconditional `currency: currency ?? 'USD'` assignment with a conditional: `const updateData = { hourlyRate: hourlyRate ?? null }; if (currency !== undefined) updateData.currency = currency`. Currency is now only written to the database when the caller explicitly provides it; omitting it leaves the existing stored currency untouched.

---

### WR-03: Ex-company-members still appear in cost breakdown with zero rates

**Files modified:** `server/src/modules/cost/cost.service.js`
**Commit:** 9153758
**Applied fix:** After building `rateMap` from `companyMembers`, added a filter step: built `companyMemberUserIds` as a Set and filtered `projectMembers` down to `activeProjectMembers` — only those still present in the company. When `project.companyId` is null (legacy), all project members are kept. The breakdown is now built from `activeProjectMembers` only, eliminating misleading zero-rate rows.

---

### WR-04: `actualCostColor` comparison runs `undefined > undefined` in DEVELOPER view

**Files modified:** `client/src/pages/CostPage.jsx`
**Commit:** 85aa867
**Applied fix:** Wrapped the entire `actualCostColor` ternary behind a `hasCostData` guard. When cost fields are absent (DEVELOPER role), the color immediately resolves to `'text-white'` without evaluating `item.actualCost > item.estimatedCost`.

---

### WR-05: Stale breakdown persists behind error banner on fetch failure

**Files modified:** `client/src/stores/useCostStore.js`
**Commit:** f5896f0
**Applied fix:** Replaced the bare `set({ loading: false })` in the catch block with a functional update that deletes `breakdownByProject[projectId]` before returning the new state. On any fetch failure, `CostPage` now receives an empty breakdown and renders the empty-state UI alongside the error banner, rather than showing stale data from a previous successful fetch.

---

_Fixed: 2026-04-20_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
