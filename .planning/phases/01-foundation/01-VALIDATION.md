---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-17
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (Wave 0 installs) |
| **Config file** | none — Wave 0 installs |
| **Quick run command** | `cd server && npx vitest run --reporter=verbose` |
| **Full suite command** | `cd server && npx vitest run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** `grep -r "function getMember" server/src/modules/ || echo "PASS"` + `grep -r "function requireMember" server/src/modules/ || echo "PASS"`
- **After every plan wave:** `cd server && npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green + all grep gates return zero results
- **Max feedback latency:** ~15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 1 | INFR-01 | — | getMember not defined outside permissions.js | grep | `grep -r "function getMember" server/src/modules/ \|\| echo "PASS"` | N/A | ⬜ pending |
| 1-01-02 | 01 | 1 | INFR-01 | — | requireMember not defined outside permissions.js | grep | `grep -r "function requireMember" server/src/modules/ \|\| echo "PASS"` | N/A | ⬜ pending |
| 1-01-03 | 01 | 1 | INFR-03 | T-VIEWER | VIEWER cannot create task (403) | unit | `cd server && npx vitest run tests/permissions.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-01-04 | 01 | 1 | INFR-03 | T-VIEWER | VIEWER cannot write checklist item (403) | unit | `cd server && npx vitest run tests/permissions.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-02-01 | 02 | 1 | INFR-02 | — | Task has @@index([projectId, status]) in schema | grep | `grep "projectId, status" server/prisma/schema.prisma` | N/A | ⬜ pending |
| 1-02-02 | 02 | 1 | INFR-02 | — | TimeLog has @@index([taskId]) in schema | grep | `grep "@@index.*taskId" server/prisma/schema.prisma` | N/A | ⬜ pending |
| 1-02-03 | 02 | 1 | INFR-02 | — | ProjectMember has @@index([userId]) in schema | grep | `grep "@@index.*userId" server/prisma/schema.prisma` | N/A | ⬜ pending |
| 1-03-01 | 03 | 1 | INFR-04 | T-REPLAY | Replaying consumed refresh token returns 401 | unit | `cd server && npx vitest run tests/auth.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-03-02 | 03 | 1 | INFR-04 | T-REPLAY | Refresh response includes new refreshToken field | unit | `cd server && npx vitest run tests/auth.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-04-01 | 04 | 2 | TENT-01 | — | User can create company (201 response) | unit | `cd server && npx vitest run tests/companies.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-04-02 | 04 | 2 | TENT-02 | — | Company admin can invite user by email | unit | `cd server && npx vitest run tests/companies.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-05-01 | 05 | 2 | TENT-03 | — | Company admin can create team with members | unit | `cd server && npx vitest run tests/teams.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-05-02 | 05 | 2 | TENT-04 | — | Team can be assigned to project | unit | `cd server && npx vitest run tests/teams.test.js` | ❌ Wave 0 | ⬜ pending |
| 1-05-03 | 05 | 2 | TENT-05 | T-TENANT | User from different company gets 403 on project endpoint | unit | `cd server && npx vitest run tests/tenant-isolation.test.js` | ❌ Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `cd server && npm install --save-dev vitest` — install test framework
- [ ] `server/tests/permissions.test.js` — stubs for INFR-01, INFR-03
- [ ] `server/tests/auth.test.js` — stubs for INFR-04
- [ ] `server/tests/companies.test.js` — stubs for TENT-01, TENT-02
- [ ] `server/tests/teams.test.js` — stubs for TENT-03, TENT-04
- [ ] `server/tests/tenant-isolation.test.js` — stubs for TENT-05
- [ ] Test database setup (`DATABASE_URL_TEST` env var or in-memory Prisma test utilities)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Refresh token client storage atomicity | INFR-04 | Requires browser localStorage inspection | Log in, check localStorage has refreshToken, trigger token refresh, verify new refreshToken value stored |
| Company context appears in project navigation | TENT-01 | UI flow — select company → view its projects | Create company, navigate to projects, verify company selector present |
| Team assignment auto-creates ProjectMember rows | TENT-04 | Requires DB inspection post-assignment | Assign team to project, query ProjectMember table, verify team members present |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
