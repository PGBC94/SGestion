---
phase: 4
slug: estimation-cost
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-20
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.1.4 |
| **Config file** | none (inline in package.json scripts: `"test": "vitest run"`) |
| **Quick run command** | `cd server && npx vitest run tests/cost.test.js` |
| **Full suite command** | `cd server && npx vitest run` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd server && npx vitest run tests/cost.test.js`
- **After every plan wave:** Run `cd server && npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 4-01-01 | 01 | 0 | COST-01..06 | T-4-01 | Wave 0 stubs; all describe blocks present | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-02-01 | 02 | 1 | COST-03 | T-4-02 | `updateMemberRate` stores hourlyRate + currency | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-02-02 | 02 | 1 | COST-03 | T-4-02 | Non-admin PATCH /rate returns 403 | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-03-01 | 03 | 1 | COST-01 | — | estimatedHours accepted in task create/update | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-04-01 | 04 | 2 | COST-04, COST-05 | T-4-01 | getCostBreakdown returns estimatedCost + actualCost for SM | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-04-02 | 04 | 2 | COST-06 | T-4-01 | DEVELOPER response has NO hourlyRate/estimatedCost/actualCost keys | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-04-03 | 04 | 2 | COST-06 | T-4-01 | Cross-tenant projectId returns 403 | unit | `cd server && npx vitest run tests/cost.test.js` | ❌ W0 | ⬜ pending |
| 4-05-01 | 05 | 3 | COST-01 | — | estimatedHours renders in task detail drawer | manual | N/A | N/A | ⬜ pending |
| 4-06-01 | 06 | 3 | COST-04, COST-05, COST-06 | T-4-01 | SM/PO see cost columns; Developer sees hours only | manual | N/A | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/tests/cost.test.js` — stubs for COST-01 through COST-06 (8 test cases: updateMemberRate admin guard, updateMemberRate stores rate, getCostBreakdown SM returns cost fields, getCostBreakdown DEVELOPER strips cost fields, estimatedHours accepted, actualHours aggregated, cross-tenant 403, Prisma Decimal conversion)
- [ ] Mock entries added for `prisma.companyMember.update`, `prisma.timeLog.groupBy`, `prisma.task.groupBy`, `prisma.companyMember.findMany` in `server/tests/__mocks__/prisma.js` (or equivalent mock factory)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| estimatedHours field visible in task detail drawer | COST-01 | UI wiring — no server test covers form field presence | Open task in active sprint → confirm estimatedHours input appears in detail drawer |
| CostPage renders cost columns for SM/PO, hides for Developer | COST-06 | Role-conditional column rendering — data-driven from server response | Login as SM → open CostPage → confirm cost columns visible; login as Developer → confirm cost columns absent |
| Sprint selector on CostPage defaults to active sprint | COST-04, COST-05 | UX default behavior — no automated test for default route state | Open CostPage with active sprint → confirm active sprint pre-selected in dropdown |
| Rate set by company admin persists after refresh | COST-03 | Persistence smoke test — covers full round-trip | Set hourlyRate via PATCH → refresh CostPage → confirm rate reflected in cost totals |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
