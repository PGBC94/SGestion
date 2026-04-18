---
phase: 01-foundation
verified: 2026-04-17T00:51:00Z
status: gaps_found
score: 5/6 must-haves verified
overrides_applied: 0
gaps:
  - truth: "Calling any project or task endpoint with credentials from a different company returns HTTP 403 — cross-company access is blocked server-side (TENT-05 / SC-3)"
    status: partial
    reason: "assignToProject in teams.service.js accepts any projectId without verifying the project belongs to the same company as the team. A company ADMIN can assign a team to a foreign company's project and auto-provision ProjectMember rows in it — a tenant-isolation bypass confirmed by code review (CR-01)."
    artifacts:
      - path: "server/src/modules/teams/teams.service.js"
        issue: "assignToProject (lines 76-102) calls getCompanyMember(team.companyId, callerId) to validate the caller but never verifies project.companyId === team.companyId. The fix is one prisma.project.findUnique call and a companyId equality check before the transaction."
    missing:
      - "Add project lookup and cross-company check in assignToProject: load project, verify project.companyId === team.companyId, throw 403 if mismatch"

  - truth: "No service file outside server/src/lib/permissions.js contains a local definition of getMember, requireMember, or requireOwnerOrAdmin (INFR-01 / SC-4)"
    status: partial
    reason: "The getMember and requireMember hard gates both pass (grep returns zero results). requireOwnerOrAdmin also has no local definitions in any module. However, two secondary authorization gaps were found that compromise the integrity of the overall permission model: (1) removeMember in companies.service.js allows any ADMIN to delete the company OWNER membership — no guard blocks this (CR-02); (2) updateLog and deleteLog in time-logs.service.js lack the ownership check present in stopTimer — any non-VIEWER project member can modify another user's time logs (CR-03). These are not violations of the getMember/requireMember grep gate, but they are substantive permission model gaps introduced in this phase."
    artifacts:
      - path: "server/src/modules/companies/companies.service.js"
        issue: "removeMember (lines 75-81) calls requireCompanyAdmin(caller) then deletes the target unconditionally. No check that target.role !== 'OWNER'. An ADMIN can orphan the company by removing the OWNER."
      - path: "server/src/modules/time-logs/time-logs.service.js"
        issue: "updateLog (lines 93-124) and deleteLog (lines 126-141) check project membership and VIEWER status but never check log.userId === userId. stopTimer (line 56) correctly performs this check. The ownership check is present for stopTimer but absent from both edit/delete paths."
    missing:
      - "Add owner-protection guard in removeMember: load target membership, throw 400 if target.role === 'OWNER'"
      - "Add ownership check in updateLog after requireNotViewer: if (log.userId !== userId) throw 403"
      - "Add ownership check in deleteLog after requireNotViewer: if (log.userId !== userId) throw 403"
---

# Phase 1: Foundation Verification Report

**Phase Goal:** Establish the security and authorization foundation — consolidated permissions library, tenant isolation guards, database indexes, refresh token rotation, and Company/Team hierarchy — that all subsequent phases depend on.
**Verified:** 2026-04-17T00:51:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC-1 | A user can create a company and invite colleagues by email; invited users appear in the company member list | VERIFIED | companies.service.js: createCompany uses prisma.$transaction (OWNER auto-assigned); inviteMember finds user by email, creates CompanyMember with P2002 duplicate guard; listMembers requires CompanyMember check |
| SC-2 | A company admin can create a team, assign company members to it, and assign the team to a project | VERIFIED | teams.service.js: createTeam requires requireCompanyAdmin; addTeamMember validates target is a company member first; assignToProject creates TeamProject + upserts ProjectMember rows for all team members inside prisma.$transaction |
| SC-3 | Calling any project or task endpoint with credentials from a different company returns HTTP 403 — cross-company access is blocked server-side | PARTIAL FAIL | requireSameCompany called in all 6 existing service files (27 call sites confirmed). HOWEVER: teams.service.js assignToProject does not verify project.companyId matches team.companyId — a company ADMIN can assign a team to a foreign company's project, bypassing tenant isolation (CR-01) |
| SC-4 | No service file outside permissions.js contains a local definition of getMember, requireMember, or requireOwnerOrAdmin — confirmed by grep | VERIFIED | `grep -r "function getMember" server/src/modules/` → zero results. `grep -r "function requireMember" server/src/modules/` → zero results. `grep -r "function requireOwnerOrAdmin" server/src/modules/` → zero results |
| SC-5 | A VIEWER project member cannot write tasks, checklist items, bugs, or time logs — requireNotViewer is enforced across all write endpoints | VERIFIED | requireNotViewer present: tasks (6 calls), bugs (3 calls), checklists (4 calls), labels (1 call), time-logs (4 calls — including stopTimer which now has member lookup before ownership check). Total: 18+ call sites across write mutations |
| SC-6 | Logging out and replaying the old refresh token returns HTTP 401 — token rotation is active and consumed tokens are invalidated | VERIFIED | auth.service.js refresh(): prisma.$transaction deletes consumed token (tx.refreshToken.delete) and creates new pair atomically. JWT signature verified before DB hit. Client axios.js line 67 stores rotated token. vitest auth.test.js confirms: tx delete called with old token, replay returns 401, bad JWT returns 401 — all 27 tests pass |

**Score:** 5/6 truths verified (SC-3 partial fail)

---

### Deferred Items

The ROADMAP INFR-02 requirement lists four indexes: `@@index([projectId, status])` on Task, `@@index([sprintId, assigneeId, status])` on Task, `@@index([taskId])` on TimeLog, `@@index([userId])` on ProjectMember. The compound `@@index([sprintId, assigneeId, status])` on Task is deferred to Phase 2 because the `sprintId` field does not yet exist on the Task model. This is explicitly documented in the PLAN frontmatter as an assumption and noted in the SUMMARY. The three Phase 1-applicable indexes are present and verified.

| # | Item | Addressed In | Evidence |
|---|------|-------------|----------|
| 1 | `@@index([sprintId, assigneeId, status])` on Task | Phase 2 | Phase 2 technical task 3: "Add sprintId String?, ... Add @@index([projectId, sprintId]), @@index([assigneeId]) to Task" — the sprintId compound index lands with the Sprint migration |

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `server/src/lib/permissions.js` | Centralized permission guards | VERIFIED | 11 exports: getProjectMember, requireProjectMember, requireOwnerOrAdmin, requireOwner, requireNotViewer, requireSameCompany, getCompanyMember, requireCompanyMember, requireCompanyAdmin, requireScrumMasterOrAbove, requireProductOwner. Single import from ./prisma.js only |
| `server/prisma/schema.prisma` | 3 Phase 1 indexes + 5 new models + CompanyRole enum | VERIFIED | @@index([projectId, status]) on Task, @@index([taskId]) on TimeLog, @@index([userId]) on ProjectMember confirmed. model Company, CompanyMember, Team, TeamMember, TeamProject all present. enum CompanyRole at line 59 |
| `server/prisma/migrations/20260418024720_phase1_indexes/migration.sql` | Phase 1 DB indexes migration | VERIFIED | Exists. Contains only CREATE INDEX statements (3 indexes). No table creation or data modification |
| `server/prisma/migrations/20260418030515_phase1_company_team/migration.sql` | Company/Team schema migration | VERIFIED | Exists. Creates CompanyRole enum, 5 tables, adds Project.companyId FK |
| `server/src/lib/enums.js` | Server-side enum constants | VERIFIED | Exports TaskStatus, ProjectRole, CompanyRole. Zero import statements |
| `server/src/modules/auth/auth.service.js` | Atomic refresh token rotation | VERIFIED | prisma.$transaction at line 103, tx.refreshToken.delete at line 114, tx.refreshToken.create at line 120, JWT_REFRESH_EXPIRES_IN env-var parsing at lines 19-25 |
| `client/src/api/axios.js` | Client refresh token persistence | VERIFIED | localStorage.setItem('refreshToken', data.refreshToken) at line 67, immediately after accessToken setItem at line 66 |
| `server/src/modules/companies/companies.service.js` | Company CRUD + member management | VERIFIED | 9 exports confirmed. createCompany uses transaction. inviteMember handles P2002. OWNER-protection for removeMember is MISSING (CR-02 gap) |
| `server/src/modules/teams/teams.service.js` | Team CRUD + project assignment | VERIFIED | 8 exports confirmed. assignToProject uses transaction with projectMember.upsert. Cross-company project check MISSING (CR-01 gap) |
| `server/src/app.js` | Route registration for /api/companies and /api/teams | VERIFIED | app.use('/api/companies', companiesRoutes) at line 58, app.use('/api/teams', teamsRoutes) at line 59 |
| `client/src/api/companies.api.js` | HTTP client for company endpoints | VERIFIED | Exists. 9 exported functions (grep count: 9). Uses shared api axios instance |
| `client/src/stores/useCompanyStore.js` | Zustand company state store | VERIFIED | Exists. Default export. companies[], currentCompany state with setters and CRUD actions |
| `client/src/pages/ProjectsPage.jsx` | Company selector + scoped project fetch | VERIFIED | Imports useCompanyStore and listCompanyProjects. currentCompany drives conditional fetch (lines 31-32). Company selector renders at line 83 |
| `server/package.json` | vitest as devDependency | VERIFIED | vitest ^4.1.4 in devDependencies. test/test:watch scripts present |
| `server/tests/permissions.test.js` | INFR-01/INFR-03 behavioral tests | VERIFIED | 9 it() blocks. Real assertions: VIEWER → 403, MEMBER → no throw, null → 403 |
| `server/tests/auth.test.js` | INFR-04 rotation tests | VERIFIED | 3 it() blocks. Real mock assertions: tx.delete called with old token, tx.create called, replay returns 401, bad JWT returns 401 |
| `server/tests/companies.test.js` | TENT-01/TENT-02 scaffolds | VERIFIED (scaffolds) | 6 it() blocks with expect(true).toBe(true) placeholders — intentional scaffolds |
| `server/tests/teams.test.js` | TENT-03/TENT-04 scaffolds | VERIFIED (scaffolds) | 6 it() blocks with expect(true).toBe(true) placeholders — intentional scaffolds |
| `server/tests/tenant-isolation.test.js` | TENT-05 scaffolds | VERIFIED (scaffolds) | 3 it() blocks with expect(true).toBe(true) placeholders — intentional scaffolds |
| `client/src/constants/enums.js` | CompanyRole client mirror | VERIFIED | export const CompanyRole with OWNER/ADMIN/MEMBER values matches server/src/lib/enums.js |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| tasks/bugs/checklists/labels/time-logs/projects service files | server/src/lib/permissions.js | `from '../../lib/permissions.js'` | WIRED | 8 service files import (6 original + 2 new: companies + teams) |
| server/src/modules/companies/companies.routes.js | server/src/app.js | app.use('/api/companies', companiesRoutes) | WIRED | Line 58 confirmed |
| server/src/modules/teams/teams.routes.js | server/src/app.js | app.use('/api/teams', teamsRoutes) | WIRED | Line 59 confirmed |
| teams.service.js assignToProject() | prisma.projectMember.upsert | prisma.$transaction with upsert | WIRED | projectMember.upsert at line 92 inside transaction at line 85 |
| auth.service.js refresh() | auth.controller.js | service return { accessToken, refreshToken } passthrough | WIRED | Controller uses `res.json(result)` passthrough; service returns both tokens in result object |
| auth.controller.js | client/src/api/axios.js | HTTP response body { accessToken, refreshToken } | WIRED | axios.js lines 66-67 store both tokens |
| client/src/pages/ProjectsPage.jsx | client/src/stores/useCompanyStore.js | useCompanyStore() hook | WIRED | Imported at line 6, used at line 16 |
| client/src/pages/ProjectsPage.jsx | client/src/api/companies.api.js | listProjects(companyId) call | WIRED | listCompanyProjects called conditionally at line 32 |
| tasks.service.js | permissions.js requireSameCompany | await requireSameCompany(project, userId) | WIRED | 9 call sites in tasks.service.js alone |
| teams.service.js assignToProject() | project cross-company check | prisma.project.findUnique + companyId equality | NOT WIRED | Missing — CR-01 gap |

---

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| ProjectsPage.jsx | projects[] | listCompanyProjects(currentCompany.id) → /api/companies/:id/projects → companies.service.js listProjects → prisma.project.findMany({ where: { companyId } }) | YES — real DB query scoped by companyId | FLOWING |
| ProjectsPage.jsx | companies[] | getCompanies() → /api/companies → getUserCompanies → prisma.companyMember.findMany | YES — real DB query for user memberships | FLOWING |

---

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| vitest test suite passes | `cd server && npx vitest run` | 5 passed, 27 tests passed, 0 failed | PASS |
| No local getMember definitions | `grep -r "function getMember" server/src/modules/` | zero results | PASS |
| No local requireMember definitions | `grep -r "function requireMember" server/src/modules/` | zero results | PASS |
| All 6 service files import permissions | `grep -r "from '../../lib/permissions.js'" server/src/modules/ \| wc -l` | 8 results (includes companies + teams) | PASS |
| requireSameCompany in all 6 original service files | grep across 6 service files | 32 call sites across tasks, bugs, checklists, labels, projects, time-logs | PASS |
| Phase 1 indexes migration applied | `ls server/prisma/migrations/20260418024720_phase1_indexes/` | migration.sql exists | PASS |
| Company/Team migration applied | `ls server/prisma/migrations/20260418030515_phase1_company_team/` | migration.sql exists | PASS |
| assignToProject cross-company guard | grep for project.companyId comparison in teams.service.js | not found | FAIL |
| removeMember OWNER protection | grep for target.role check in companies.service.js removeMember | not found | FAIL |
| updateLog/deleteLog ownership check | grep for log.userId comparison in updateLog/deleteLog | not found | FAIL |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| INFR-01 | 01-01 | getMember/requireMember consolidated into permissions.js; hard gate for all phases | SATISFIED | grep returns zero results in all modules; 8 service files import from permissions.js; 11 exports confirmed |
| INFR-02 | 01-02 | DB indexes: @@index([projectId, status]) on Task, @@index([taskId]) on TimeLog, @@index([userId]) on ProjectMember | SATISFIED (3/4 — 4th deferred to Phase 2) | All 3 Phase 1 indexes confirmed in schema.prisma and migration SQL; compound sprintId index deferred to Phase 2 per plan design |
| INFR-03 | 01-01 | VIEWER role enforced server-side on all write endpoints | SATISFIED | requireNotViewer confirmed: tasks(6), bugs(3), checklists(4), labels(1), time-logs(4). stopTimer has member lookup before ownership check |
| INFR-04 | 01-03 | Refresh token rotated on use; consumed tokens invalidated | SATISFIED | prisma.$transaction wraps delete+create; JWT verified before DB hit; client stores rotated token; behavioral tests pass |
| TENT-01 | 01-04, 01-05, 01-06 | User can create a company as top-level tenant boundary | SATISFIED | Company model in schema, migration applied, createCompany service creates Company + OWNER CompanyMember in transaction, /api/companies route wired, client companies.api.js + useCompanyStore.js implemented |
| TENT-02 | 01-05, 01-06 | Company admin can invite users by email | SATISFIED | inviteMember: requireCompanyAdmin guard, user lookup by email, P2002 duplicate handling, listMembers endpoint confirmed |
| TENT-03 | 01-04, 01-05 | Company admin can create teams and assign company members | SATISFIED | Team model in schema, teams.service.js createTeam requires requireCompanyAdmin, addTeamMember validates target is company member first |
| TENT-04 | 01-04, 01-05 | Teams can be assigned to projects within the company | SATISFIED WITH GAP | TeamProject model in schema, assignToProject creates association and auto-provisions ProjectMember rows. GAP: no cross-company project check (CR-01) |
| TENT-05 | 01-05 | All project data scoped to its company — cross-company access blocked server-side | PARTIAL | requireSameCompany wired in all 6 existing service files (32 call sites). GAP: assignToProject in teams module lacks the guard — a team ADMIN can assign to foreign company projects (CR-01) |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| server/src/modules/teams/teams.service.js | 76-102 | assignToProject lacks cross-company project validation — no check that project.companyId === team.companyId | BLOCKER | Tenant isolation bypass: company ADMIN can link a team to any project regardless of company boundary, auto-provisioning ProjectMember rows in a foreign company's project |
| server/src/modules/companies/companies.service.js | 75-81 | removeMember lacks OWNER protection — requireCompanyAdmin passes for ADMIN callers who can then target OWNER membership | BLOCKER | Authorization bypass: any ADMIN can delete the company OWNER, permanently orphaning the company with no recovery path |
| server/src/modules/time-logs/time-logs.service.js | 93-124, 126-141 | updateLog and deleteLog lack ownership check (log.userId !== userId) that is correctly present in stopTimer | BLOCKER | Privilege escalation: any non-VIEWER project member can overwrite or delete another user's time logs, corrupting analytics |
| server/tests/companies.test.js, teams.test.js, tenant-isolation.test.js | all | TODO stub tests (expect(true).toBe(true)) for critical authorization paths including TENT-05 cross-company isolation | WARNING | No automated safety net for the authorization gaps above — CI cannot detect CR-01/CR-02/CR-03 regressions |
| server/src/lib/enums.js | file | Partial Prisma enum mirror — TaskType, Priority, BugStatus, ProjectStatus present in schema but absent from server enums file | INFO | Future code importing these values from enums.js gets undefined at runtime; does not affect Phase 1 functionality |

---

### Human Verification Required

None for automated checks. The following behaviors require human or integration-test verification after gaps are closed:

#### 1. Company Invite Flow (TENT-02)

**Test:** Create a company, invite a second user by email, then call GET /api/companies/:id/members as the inviter.
**Expected:** The invited user appears in the member list with role ADMIN or MEMBER (not OWNER).
**Why human:** Requires two user accounts and a running DB with both users registered.

#### 2. Cross-Company 403 After CR-01 Fix

**Test:** After fixing assignToProject, attempt to assign a team from Company A to a project owned by Company B using a Company A admin's credentials.
**Expected:** HTTP 403 with message "El proyecto no pertenece a esta empresa."
**Why human:** Requires two companies, two projects, one team — integration test with running DB.

---

### Gaps Summary

Three blocker gaps were found. All three are in Phase 1 module code (not in the foundational permissions library itself). The permissions library and its wiring into the 6 original service files are correct — the INFR-01 hard gate passes cleanly.

**Gap 1 — CR-01: assignToProject cross-company bypass (teams.service.js)**
Root cause: The plan specified `requireSameCompany` be wired into the 6 existing service files but did not specify that `assignToProject` (in the new teams module) also needed a project-to-team company boundary check. The teams module calls `getCompanyMember(team.companyId, callerId)` for the caller but never verifies the target project's companyId. Fix: one `prisma.project.findUnique` lookup + `project.companyId !== team.companyId` guard.

**Gap 2 — CR-02: removeMember OWNER removal (companies.service.js)**
Root cause: `requireCompanyAdmin` is defined as passing for OWNER and ADMIN roles — the correct guard for most admin operations. But `removeMember` applies it without additionally protecting the OWNER membership row. Fix: load target membership and throw 400 if `target.role === 'OWNER'`.

**Gap 3 — CR-03: updateLog/deleteLog missing ownership check (time-logs.service.js)**
Root cause: `stopTimer` correctly added the ownership check (`log.userId !== userId`) as a special case per the plan, but `updateLog` and `deleteLog` received only the project/member/VIEWER checks — the same ownership guard was not applied. Fix: add `if (log.userId !== userId)` throw 403 after `requireNotViewer(member)` in both functions.

All three gaps were identified during code review (01-REVIEW.md CR-01, CR-02, CR-03). The core Phase 1 infrastructure (permissions.js, indexes, migrations, refresh token rotation, route wiring) is fully verified and correct. The gaps are localized to two service files and are each a targeted 3-5 line fix.

---

_Verified: 2026-04-17T00:51:00Z_
_Verifier: Claude (gsd-verifier)_
