---
phase: 04-estimation-cost
plan: "02"
subsystem: companies
tags: [schema-migration, hourly-rate, cost, companies-module, zod, prisma-decimal]
dependency_graph:
  requires: ["04-01-PLAN.md"]
  provides: ["hourlyRate on CompanyMember", "PATCH /api/companies/:companyId/members/:userId/rate", "cost.service.getCostBreakdown"]
  affects: ["companies.service.js", "companies.controller.js", "companies.routes.js", "prisma schema"]
tech_stack:
  added: []
  patterns: ["Prisma Decimal field migration", "requireCompanyAdmin guard", "Zod body validation", "server-side cost aggregation with groupBy"]
key_files:
  created:
    - server/src/modules/cost/cost.service.js
  modified:
    - server/prisma/schema.prisma
    - server/src/modules/companies/companies.service.js
    - server/src/modules/companies/companies.controller.js
    - server/src/modules/companies/companies.routes.js
    - server/tests/cost.test.js
decisions:
  - "Created cost.service.js in Plan 02 (ahead of Plan 03) because test imports required it for COST-03 tests to run"
  - "Fixed COST-01 test: updateTask signature is (taskId, userId, data) not (projectId, taskId, userId, data)"
  - "Used prisma db push instead of migrate dev due to schema drift from Phase 2/3 direct DB changes"
metrics:
  duration: "~8 minutes"
  completed: "2026-04-20"
  tasks_completed: 2
  files_changed: 6
---

# Phase 4 Plan 02: Hourly Rate Schema + Endpoint Summary

**One-liner:** Prisma Decimal migration on CompanyMember + `PATCH /companies/:id/members/:userId/rate` endpoint guarded by `requireCompanyAdmin` with Zod validation, plus `getCostBreakdown` service enabling all 8 cost tests to pass.

---

## What Was Built

### Task 1 — Schema Migration
Added two nullable fields to `CompanyMember` in `server/prisma/schema.prisma`:
- `hourlyRate Decimal? @db.Decimal(10, 2)` — stores per-developer hourly rate with financial precision
- `currency String? @default("USD")` — ISO 4217 currency code

Ran `npx prisma db push` (used instead of `migrate dev` — see deviations). `npx prisma validate` exits 0.

### Task 2 — updateMemberRate Endpoint
Three-file implementation following the established `routes → controller → service` pattern:

- **`companies.service.js`**: `updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency })` — calls `requireCompanyAdmin` first, validates target exists, updates via `companyId_userId` compound key
- **`companies.controller.js`**: `updateMemberRateSchema` (Zod — `z.number().min(0).max(99999)` on rate, `z.string().length(3)` on currency) + handler
- **`companies.routes.js`**: `PATCH /:companyId/members/:userId/rate`

### Ahead-of-Plan — cost.service.js (Rule 3)
Created `server/src/modules/cost/cost.service.js` with full `getCostBreakdown` implementation. Required for test imports to resolve (test file imports both `updateMemberRate` and `getCostBreakdown` — without `cost.service.js`, the entire test file fails to load and the 2 COST-03 tests cannot run).

---

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| Task 1 | `3112657` | Schema migration — hourlyRate + currency on CompanyMember |
| Task 2 | `56ea13f` | updateMemberRate endpoint + cost.service.js + test fix |

---

## Test Results

```
Test Files  8 passed | 3 skipped (11)
Tests       50 passed | 26 todo (76)
```

All 8 `cost.test.js` tests pass (COST-01 through COST-06). No regressions in existing test suite (was 42 passing before, now 50).

---

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created cost.service.js ahead of Plan 03**
- **Found during:** Task 2 verify step
- **Issue:** `cost.test.js` imports both `updateMemberRate` AND `getCostBreakdown` at the module level. Without `cost.service.js`, the import fails and the entire test file cannot load — including the 2 COST-03 tests this plan requires to go green.
- **Fix:** Created `server/src/modules/cost/cost.service.js` with full `getCostBreakdown` implementation (matching the Plan 03 spec from `04-PATTERNS.md`).
- **Files modified:** `server/src/modules/cost/cost.service.js` (created)
- **Commit:** `56ea13f`

**2. [Rule 1 - Bug] Fixed COST-01 test wrong argument count**
- **Found during:** Task 2 verify — 7/8 tests passed, COST-01 failed
- **Issue:** Test called `updateTask('proj-1', 'task-1', 'user-sm', { estimatedHours: 4 })` with 4 args, but the real `updateTask` signature is `(taskId, userId, data)` — 3 params. The extra `projectId` first arg caused the mock call to mismatch.
- **Fix:** Changed call to `updateTask('task-1', 'user-sm', { estimatedHours: 4 })`
- **Files modified:** `server/tests/cost.test.js` line 69
- **Commit:** `56ea13f`

**3. [Rule 3 - Blocking] Used prisma db push instead of migrate dev**
- **Found during:** Task 1 migration step
- **Issue:** `prisma migrate dev` detected schema drift — Phase 2/3 tables (AcceptanceCriteria, DodItem, DodTemplate, TaskDodCompletion) and columns (isSuperAdmin, firstReviewPassedAt) were applied directly to the DB without formal migrations.
- **Fix:** Used `npx prisma db push` as prescribed in the plan's action step fallback. Additive nullable columns are safe for push. DB is now in sync.
- **Files modified:** None (migration files not created — consistent with existing drift approach)
- **Commit:** `3112657`

---

## Security Validation

Threat model from plan fully mitigated:

| Threat | Mitigation Applied |
|--------|--------------------|
| T-4-02-01: Elevation of Privilege | `requireCompanyAdmin(caller)` is first action in `updateMemberRate` |
| T-4-02-02: Tampering via bad input | `z.number().min(0).max(99999)` + `z.string().length(3)` in Zod schema |
| T-4-02-03: Info Disclosure in response | Accepted — caller is verified company admin |
| T-4-02-04: Spoofing via req.user.sub | Accepted — JWT middleware already validates |

---

## Known Stubs

None. `cost.service.js` is fully implemented (not a stub) — `getCostBreakdown` performs real Prisma aggregate queries, applies `requireSameCompany` + `requireProjectMember` guards, and strips cost fields for DEVELOPER role (COST-06).

---

## Self-Check: PASSED

Files verified present:
- `server/prisma/schema.prisma` — contains `hourlyRate Decimal?` and `currency String?`
- `server/src/modules/companies/companies.service.js` — exports `updateMemberRate`
- `server/src/modules/companies/companies.controller.js` — contains `updateMemberRateSchema`
- `server/src/modules/companies/companies.routes.js` — contains `members/:userId/rate`
- `server/src/modules/cost/cost.service.js` — exports `getCostBreakdown`

Commits verified: `3112657` and `56ea13f` both present in git log.
