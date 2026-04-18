---
phase: 01-foundation
verified: 2026-04-18T01:35:00Z
status: human_needed
score: 6/6 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 5/6
  gaps_closed:
    - "CR-01: assignToProject now verifies project.companyId === team.companyId before transaction"
    - "CR-02: removeMember now blocks OWNER membership deletion with HTTP 400"
    - "CR-03: updateLog and deleteLog now enforce log.userId === userId with HTTP 403"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Company invite flow — create a company, invite a second registered user by email via POST /api/companies/:id/members, then GET /api/companies/:id/members as the inviter"
    expected: "The invited user appears in the member list with role ADMIN or MEMBER (not OWNER). Inviter receives 201 on invite, 200 with array on list."
    why_human: "Requires two live user accounts and a running DB. No unit test covers the full HTTP round-trip including auth middleware."
  - test: "Cross-company 403 after CR-01 fix — create Company A and Company B with separate projects; as a Company A admin, attempt POST /api/teams/:teamId/projects with a projectId belonging to Company B"
    expected: "HTTP 403 with JSON body containing message 'El proyecto no pertenece a esta empresa.'"
    why_human: "Requires two companies, two projects, and a running DB. The unit test (tenant-isolation.test.js) confirms the service-layer guard fires, but the full HTTP response shape and middleware stack need integration verification."
---

# Phase 1: Foundation Verification Report

**Phase Goal:** The codebase has a single authoritative permissions library and a working multi-tenant hierarchy (Company → Projects → Teams) that all future modules build on.
**Verified:** 2026-04-18T01:35:00Z
**Status:** human_needed
**Re-verification:** Yes — after gap closure (CR-01, CR-02, CR-03 fixed in plan 01-07)

---

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC-1 | A user can create a company and invite colleagues by email; invited users appear in the company member list | VERIFIED | companies.service.js: createCompany uses prisma.$transaction auto-assigning OWNER; inviteMember finds user by email, creates CompanyMember with P2002 duplicate guard; listMembers verified wired |
| SC-2 | A company admin can create a team, assign company members to it, and assign the team to a project | VERIFIED | teams.service.js: createTeam requires requireCompanyAdmin; addTeamMember validates target is a company member first; assignToProject creates TeamProject and upserts ProjectMember rows inside prisma.$transaction — with CR-01 cross-company guard now present (lines 85-95) |
| SC-3 | Calling any project or task endpoint with credentials from a different company returns HTTP 403 — cross-company access is blocked server-side | VERIFIED | requireSameCompany wired in all 6 original service files (confirmed: tasks: 10, bugs: 4, checklists: 2, labels: 5, projects: 6, time-logs: 6 call sites). CR-01 fix: assignToProject now loads project and checks project.companyId !== team.companyId (line 91) before transaction. Unit test in tenant-isolation.test.js confirms 403 for cross-company attempt. |
| SC-4 | No service file outside permissions.js contains a local definition of getMember, requireMember, or requireOwnerOrAdmin — confirmed by grep | VERIFIED | grep -r "function getMember" server/src/modules/ → zero results. grep -r "function requireMember" server/src/modules/ → zero results. INFR-01 hard gate passes cleanly. |
| SC-5 | A VIEWER project member cannot write tasks, checklist items, bugs, or time logs — requireNotViewer is enforced across all write endpoints | VERIFIED | 23 requireNotViewer call sites across write mutations: tasks (6+), bugs (3+), checklists (4+), labels (2), time-logs (4 — startTimer, stopTimer, updateLog, deleteLog). CR-03 fix: updateLog and deleteLog now also check log.userId !== userId with 403 after requireNotViewer. |
| SC-6 | Logging out and replaying the old refresh token returns HTTP 401 — token rotation is active and consumed tokens are invalidated | VERIFIED | auth.service.js: prisma.$transaction at line 103, tx.refreshToken.delete inside transaction, tx.refreshToken.create with new token. refreshTokenExpiresAt() reads env.JWT_REFRESH_EXPIRES_IN (lines 14, 19). client/src/api/axios.js line 67: localStorage.setItem('refreshToken', data.refreshToken). All 29 vitest tests pass including auth.test.js replay-returns-401 and bad-JWT-returns-401 assertions. |

**Score:** 6/6 truths verified (all previous gaps closed)

---

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | `@@index([sprintId, assigneeId, status])` on Task | Phase 2 | Phase 2 technical task 3: "Add sprintId String?, ... Add @@index([projectId, sprintId]), @@index([assigneeId]) to Task" — the compound sprintId index lands with the Sprint migration when the sprintId field is introduced |

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `server/src/lib/permissions.js` | Centralized permission guards | VERIFIED | 11 exports: getProjectMember, requireProjectMember, requireOwnerOrAdmin, requireOwner, requireNotViewer, requireSameCompany, getCompanyMember, requireCompanyMember, requireCompanyAdmin, requireScrumMasterOrAbove, requireProductOwner. Single import from ./prisma.js only. |
| `server/prisma/schema.prisma` | 3 Phase 1 indexes + 5 new models + CompanyRole enum | VERIFIED | @@index([projectId, status]) on Task, @@index([taskId]) on TimeLog, @@index([userId]) on ProjectMember confirmed. model Company, CompanyMember, Team, TeamMember, TeamProject all present. enum CompanyRole confirmed. |
| `server/prisma/migrations/20260418024720_phase1_indexes/migration.sql` | Phase 1 DB indexes migration | VERIFIED | Exists. Contains only CREATE INDEX statements. |
| `server/prisma/migrations/20260418030515_phase1_company_team/migration.sql` | Company/Team schema migration | VERIFIED | Exists. Creates CompanyRole enum, 5 tables, adds Project.companyId FK. |
| `server/src/lib/enums.js` | Server-side enum constants | VERIFIED | Exports TaskStatus, ProjectRole, CompanyRole (3 enum blocks confirmed). Zero import statements. |
| `server/src/modules/auth/auth.service.js` | Atomic refresh token rotation | VERIFIED | prisma.$transaction at line 103. tx.refreshToken.delete and tx.refreshToken.create inside transaction. JWT_REFRESH_EXPIRES_IN env-var parsing at lines 14 and 19. |
| `client/src/api/axios.js` | Client refresh token persistence | VERIFIED | localStorage.setItem('refreshToken', data.refreshToken) at line 67, immediately after accessToken setItem at line 66. |
| `server/src/modules/companies/companies.service.js` | Company CRUD + member management | VERIFIED | 9 exports. createCompany uses transaction. inviteMember handles P2002. CR-02 fix: removeMember now loads target membership and throws 400 if target.role === 'OWNER' (lines 78-88). |
| `server/src/modules/teams/teams.service.js` | Team CRUD + project assignment | VERIFIED | 8 exports. assignToProject uses transaction with projectMember.upsert. CR-01 fix: project loaded and companyId compared to team.companyId before transaction (lines 85-95). |
| `server/src/app.js` | Route registration for /api/companies and /api/teams | VERIFIED | app.use('/api/companies', companiesRoutes) at line 58, app.use('/api/teams', teamsRoutes) at line 59. |
| `client/src/api/companies.api.js` | HTTP client for company endpoints | VERIFIED | Exists. 9 exported functions. Uses shared api axios instance. |
| `client/src/stores/useCompanyStore.js` | Zustand company state store | VERIFIED | Exists. Default export. companies[], currentCompany state with setters and CRUD actions. |
| `client/src/pages/ProjectsPage.jsx` | Company selector + scoped project fetch | VERIFIED | Imports useCompanyStore and listCompanyProjects. currentCompany drives conditional fetch. Company selector renders in JSX. |
| `server/package.json` | vitest as devDependency | VERIFIED | vitest ^4.1.4 in devDependencies. test/test:watch scripts present. |
| `server/tests/permissions.test.js` | INFR-01/INFR-03 behavioral tests | VERIFIED | Real assertions: VIEWER → 403, MEMBER → no throw, null → 403. |
| `server/tests/auth.test.js` | INFR-04 rotation tests | VERIFIED | Real mock assertions: tx.delete called with old token, tx.create called, replay → 401, bad JWT → 401. All 3 it() blocks pass. |
| `server/tests/companies.test.js` | TENT-01/TENT-02 + CR-02 tests | VERIFIED | CR-02 describe block added with 2 real assertions: OWNER removal → 400, MEMBER removal → resolves. TENT-01/TENT-02 stubs remain as planned. |
| `server/tests/teams.test.js` | TENT-03/TENT-04 + CR-01 test | VERIFIED | First TENT-04 it() replaced with CR-01 cross-company 403 assertion. |
| `server/tests/tenant-isolation.test.js` | TENT-05 real assertions | VERIFIED | Zero expect(true).toBe(true) stubs remaining. 3 real assertions: CR-01 cross-company 403, CR-03 updateLog ownership 403, CR-03 deleteLog ownership 403. |
| `client/src/constants/enums.js` | CompanyRole client mirror | VERIFIED | export const CompanyRole with OWNER/ADMIN/MEMBER values confirmed. |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| 6 original service files (tasks, bugs, checklists, labels, projects, time-logs) | server/src/lib/permissions.js | `from '../../lib/permissions.js'` import | WIRED | 8 service files total import permissions.js (6 original + companies + teams = 8 confirmed) |
| companies.routes.js | server/src/app.js | app.use('/api/companies', companiesRoutes) | WIRED | Line 58 confirmed |
| teams.routes.js | server/src/app.js | app.use('/api/teams', teamsRoutes) | WIRED | Line 59 confirmed |
| teams.service.js assignToProject() | prisma.projectMember.upsert | prisma.$transaction with upsert | WIRED | upsert inside transaction at lines 97-114 |
| teams.service.js assignToProject() | project cross-company check | prisma.project.findUnique + companyId equality | WIRED | Lines 85-95: project loaded, companyId compared, 403 if mismatch — CR-01 fix confirmed |
| companies.service.js removeMember() | OWNER protection | getCompanyMember(target) + role check | WIRED | Lines 78-88: target loaded, 400 if target.role === 'OWNER' — CR-02 fix confirmed |
| time-logs.service.js updateLog() | ownership check | log.userId !== userId guard | WIRED | Lines 108-112: 403 thrown if caller is not log owner — CR-03 fix confirmed |
| time-logs.service.js deleteLog() | ownership check | log.userId !== userId guard | WIRED | Lines 146-150: 403 thrown if caller is not log owner — CR-03 fix confirmed |
| auth.service.js refresh() | auth.controller.js | service return { accessToken, refreshToken } passthrough | WIRED | Controller uses res.json(result) passthrough; service returns both tokens |
| auth.controller.js | client/src/api/axios.js | HTTP response body { accessToken, refreshToken } | WIRED | axios.js lines 66-67 store both tokens atomically |
| client/src/pages/ProjectsPage.jsx | client/src/stores/useCompanyStore.js | useCompanyStore() hook | WIRED | Imported and destructured; currentCompany drives conditional fetch |
| client/src/pages/ProjectsPage.jsx | client/src/api/companies.api.js | listProjects(companyId) call | WIRED | listCompanyProjects called conditionally when currentCompany is set |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| ProjectsPage.jsx | projects[] | listCompanyProjects(currentCompany.id) → GET /api/companies/:id/projects → companies.service.js listProjects → prisma.project.findMany({ where: { companyId } }) | YES — real DB query scoped by companyId | FLOWING |
| ProjectsPage.jsx | companies[] | getCompanies() → GET /api/companies → getUserCompanies → prisma.companyMember.findMany with company include | YES — real DB query for user memberships | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full test suite passes (all 5 suites, 29 tests) | `cd server && npx vitest run` | 5 passed, 29 tests passed, 0 failed | PASS |
| No local getMember definitions in modules | `grep -r "function getMember" server/src/modules/` | zero results | PASS |
| No local requireMember definitions in modules | `grep -r "function requireMember" server/src/modules/` | zero results | PASS |
| All service files import permissions | `grep -r "from '../../lib/permissions.js'" server/src/modules/ \| wc -l` | 8 results | PASS |
| requireSameCompany in all 6 original service files | grep across 6 files | present in all 6 (tasks: 10, bugs: 4, checklists: 2, labels: 5, projects: 6, time-logs: 6) | PASS |
| CR-01 guard present in assignToProject | `grep "project.companyId !== team.companyId" server/src/modules/teams/teams.service.js` | match at line 91 | PASS |
| CR-02 OWNER protection in removeMember | `grep "target.role === 'OWNER'" server/src/modules/companies/companies.service.js` | match at line 84 | PASS |
| CR-03 ownership checks count (stopTimer + updateLog + deleteLog) | `grep -c "log.userId !== userId" server/src/modules/time-logs/time-logs.service.js` | 3 | PASS |
| No scaffold stubs remaining in tenant-isolation | `grep -c "expect(true).toBe(true)" server/tests/tenant-isolation.test.js` | 0 | PASS |
| Phase 1 indexes migration applied | `ls server/prisma/migrations/20260418024720_phase1_indexes/` | migration.sql exists | PASS |
| Company/Team migration applied | `ls server/prisma/migrations/20260418030515_phase1_company_team/` | migration.sql exists | PASS |

---

### CR-04 Assessment (new finding — updateLog field injection)

**Finding:** `updateLog` in time-logs.service.js does `const updateData = { ...data }` and passes it directly to `prisma.timeLog.update`. If `data` contained unexpected fields (e.g., `userId`, `taskId`), they could be injected into the DB update.

**Assessment: NOT A BLOCKER — mitigated by controller validation layer.**

The controller's `updateLogSchema` uses `z.object({ startedAt, endedAt, durationMinutes, summary })` with Zod's `safeParse`. By default, Zod's `z.object()` strips unknown keys from the parsed result — confirmed by runtime test: `safeParse({ startedAt: '...', userId: 'hacked' })` returns only `{ startedAt: '...' }`. The `data` object reaching the service is already whitelisted to the four intended fields. No injection path exists via the HTTP API.

**Severity: INFO** — The service layer would benefit from explicit field whitelisting as defense-in-depth (e.g., destructuring only the known fields before the spread), but this is not a current vulnerability given the controller schema. Not blocking phase completion.

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| INFR-01 | 01-01 | getMember/requireMember consolidated into permissions.js; hard gate for all phases | SATISFIED | grep returns zero results in all modules; 8 service files import from permissions.js; 11 exports confirmed |
| INFR-02 | 01-02 | DB indexes: @@index([projectId, status]) on Task, @@index([taskId]) on TimeLog, @@index([userId]) on ProjectMember | SATISFIED (3/4 — 4th deferred to Phase 2) | All 3 Phase 1 indexes confirmed in schema.prisma. Compound sprintId index deferred to Phase 2 where sprintId field is introduced — documented in plan frontmatter and VERIFICATION deferred items. |
| INFR-03 | 01-01, 01-07 | VIEWER role enforced server-side on all write endpoints | SATISFIED | requireNotViewer confirmed in all write mutations. CR-03 fix adds ownership checks to updateLog and deleteLog. stopTimer has been guarded since 01-01. |
| INFR-04 | 01-03 | Refresh token rotated on use; consumed tokens invalidated | SATISFIED | prisma.$transaction wraps delete+create atomically. refreshTokenExpiresAt reads JWT_REFRESH_EXPIRES_IN env var. Client stores rotated token. auth.test.js behavioral assertions all pass. |
| TENT-01 | 01-04, 01-05, 01-06 | User can create a company as top-level tenant boundary | SATISFIED | Company model in schema, migration applied, createCompany uses transaction, /api/companies wired, client companies.api.js + useCompanyStore.js implemented |
| TENT-02 | 01-05, 01-06 | Company admin can invite users by email | SATISFIED | inviteMember: requireCompanyAdmin guard, user lookup by email, P2002 duplicate handling, listMembers endpoint confirmed |
| TENT-03 | 01-04, 01-05 | Company admin can create teams and assign company members | SATISFIED | Team model in schema, createTeam requires requireCompanyAdmin, addTeamMember validates target is a company member first |
| TENT-04 | 01-04, 01-05, 01-07 | Teams can be assigned to projects within the company | SATISFIED | TeamProject model in schema, assignToProject creates association and auto-provisions ProjectMember rows inside transaction. CR-01 fix ensures project must belong to same company. |
| TENT-05 | 01-05, 01-07 | All project data scoped to its company — cross-company access blocked server-side | SATISFIED | requireSameCompany wired in all 6 existing service files. CR-01 fix closes the last gap in assignToProject. tenant-isolation.test.js has real assertions confirming 403 behavior. |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| server/src/modules/time-logs/time-logs.service.js | 115 | `const updateData = { ...data }` spreads caller data without explicit service-layer field filtering | INFO | No active vulnerability — Zod controller schema strips unknown fields before data reaches service. Defense-in-depth improvement possible but not blocking. |
| server/src/lib/enums.js | file | Partial Prisma enum mirror — TaskType, Priority, BugStatus, ProjectStatus present in Prisma schema but absent from enums.js | INFO | Future code importing these values from enums.js gets undefined at runtime. Does not affect Phase 1 functionality. Carried forward from initial verification. |

No BLOCKER anti-patterns remain. All three previous blockers (CR-01, CR-02, CR-03) are confirmed fixed.

---

### Human Verification Required

#### 1. Company Invite Flow End-to-End (TENT-02)

**Test:** Register two users. As User A, call POST /api/companies to create a company (store the companyId). Call POST /api/companies/:companyId/members with `{ email: user_b_email, role: 'ADMIN' }` using User A's JWT. Then call GET /api/companies/:companyId/members as User A.
**Expected:** HTTP 201 on invite, HTTP 200 with array containing both User A (OWNER) and User B (ADMIN) on list.
**Why human:** Requires two live user accounts and a running DB. The service-layer unit tests use mocks; no integration test covers the full HTTP path including auth middleware and real DB records.

#### 2. Cross-Company 403 Integration Test (TENT-05 / CR-01)

**Test:** Create Company A (admin: User A) and Company B (admin: User B, separate project P-B with companyId set to Company B's id). Create a team T-A in Company A. As User A, call POST /api/teams/T-A/projects with body `{ projectId: P-B.id }`.
**Expected:** HTTP 403 with JSON `{ message: "El proyecto no pertenece a esta empresa." }`.
**Why human:** Requires two companies, two users, one project scoped to Company B, and a running DB. The tenant-isolation.test.js confirms the service-layer guard fires correctly via mocks, but the full HTTP response and route middleware stack need integration verification.

---

### Gaps Summary

No gaps remaining. All three previous blockers (CR-01, CR-02, CR-03) are confirmed fixed by plan 01-07:

- **CR-01 (closed):** `assignToProject` in teams.service.js now loads the project via `prisma.project.findUnique` and throws HTTP 403 if `project.companyId !== team.companyId` — verified at line 91. Unit test in tenant-isolation.test.js confirms the 403 fires correctly.
- **CR-02 (closed):** `removeMember` in companies.service.js now loads the target membership and throws HTTP 400 if `target.role === 'OWNER'` — verified at line 84. Unit test in companies.test.js confirms the 400 fires correctly.
- **CR-03 (closed):** `updateLog` and `deleteLog` in time-logs.service.js now both check `log.userId !== userId` with HTTP 403 — verified at lines 108-112 and 146-150. Combined with the pre-existing check in `stopTimer`, all three time-log mutation paths enforce ownership. Unit tests in tenant-isolation.test.js confirm both paths.

The INFR-01 hard gate (zero local getMember/requireMember definitions) continues to pass cleanly — no regressions introduced.

Two items remain for human verification: the company invite flow end-to-end and the cross-company 403 under a running server. These require a live DB and cannot be verified programmatically.

---

_Verified: 2026-04-18T01:35:00Z_
_Verifier: Claude (gsd-verifier)_
