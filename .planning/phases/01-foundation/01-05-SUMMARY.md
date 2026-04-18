---
phase: "01-foundation"
plan: "05"
subsystem: "server/companies, server/teams, server/tenant-isolation"
tags: ["companies", "teams", "multi-tenant", "permissions", "tenant-isolation"]
dependency_graph:
  requires: ["01-01", "01-04"]
  provides: ["TENT-01", "TENT-02", "TENT-03", "TENT-04", "TENT-05"]
  affects: ["server/modules/projects", "server/modules/tasks", "server/modules/bugs", "server/modules/checklists", "server/modules/labels", "server/modules/time-logs"]
tech_stack:
  added: []
  patterns: ["routes→controller→service module pattern", "prisma.$transaction for atomic company/team creation", "projectMember.upsert for idempotent team assignment"]
key_files:
  created:
    - server/src/modules/companies/companies.routes.js
    - server/src/modules/companies/companies.controller.js
    - server/src/modules/companies/companies.service.js
    - server/src/modules/teams/teams.routes.js
    - server/src/modules/teams/teams.controller.js
    - server/src/modules/teams/teams.service.js
  modified:
    - server/src/app.js
    - server/src/modules/projects/projects.service.js
    - server/src/modules/tasks/tasks.service.js
    - server/src/modules/bugs/bugs.service.js
    - server/src/modules/checklists/checklists.service.js
    - server/src/modules/labels/labels.service.js
    - server/src/modules/time-logs/time-logs.service.js
decisions:
  - "inviteMember schema uses z.enum(['ADMIN','MEMBER']) — OWNER cannot be granted via API invite; only auto-assigned in createCompany transaction"
  - "assignToProject uses projectMember.upsert with update:{} to preserve existing roles when team member is already a project member"
  - "requireSameCompany wired into getTaskAndValidateMember helper in bugs/checklists/time-logs, covering all their exported functions in one place"
  - "tasks.service.js reorderTasks loads project per projectId inside loop — consistent tenant check per project boundary"
metrics:
  duration: "~25 minutes"
  completed_date: "2026-04-17"
  tasks_completed: 3
  files_created: 6
  files_modified: 7
---

# Phase 1 Plan 05: Companies/Teams Server Modules + Tenant Isolation Summary

Companies and teams modules built from scratch following routes→controller→service pattern. `requireSameCompany` guard wired into all 6 existing service files to enforce cross-company isolation at the DB level — any projectId guess from a different company now returns HTTP 403.

## Tasks Completed

| Task | Name | Commit | Key Files |
|------|------|--------|-----------|
| 1 | Create companies/ module | db8c27d | companies.routes.js, companies.controller.js, companies.service.js |
| 2a | Create teams/ module + wire app.js | 5f5d0d1 | teams.routes.js, teams.controller.js, teams.service.js, app.js |
| 2b | Add requireSameCompany to 6 existing service files | 4fb6a3e | projects, tasks, bugs, checklists, labels, time-logs service files |

## Endpoints Created

### /api/companies
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | / | authenticated | Create company; creator auto-assigned OWNER in transaction |
| GET | / | authenticated | List companies where caller is a member |
| GET | /:companyId | MEMBER+ | Get company details |
| PATCH | /:companyId | ADMIN/OWNER | Update company name |
| DELETE | /:companyId | OWNER only | Delete company |
| POST | /:companyId/members | ADMIN/OWNER | Invite user by email (ADMIN or MEMBER role only — not OWNER) |
| DELETE | /:companyId/members/:userId | ADMIN/OWNER | Remove member |
| GET | /:companyId/members | MEMBER+ | List all members |
| GET | /:companyId/projects | MEMBER+ | List all company projects |

### /api/teams
| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | / | ADMIN/OWNER | Create team within a company |
| GET | / | MEMBER+ | List teams for a company (?companyId query param) |
| GET | /:teamId | MEMBER+ | Get team details |
| PATCH | /:teamId | ADMIN/OWNER | Update team name |
| DELETE | /:teamId | ADMIN/OWNER | Delete team |
| POST | /:teamId/members | ADMIN/OWNER | Add company member to team (validates company membership first) |
| DELETE | /:teamId/members/:userId | ADMIN/OWNER | Remove member from team |
| POST | /:teamId/projects | ADMIN/OWNER | Assign team to project; auto-creates ProjectMember rows (role: MEMBER, upsert preserves existing roles) |

## requireSameCompany Wiring — Exact Functions Updated

| Service File | Functions Updated | Pattern Used |
|---|---|---|
| projects.service.js | getProjectById, updateProject, deleteProject, addMember, removeMember | Load project → requireSameCompany → member check |
| tasks.service.js | getTasks, createTask (direct projectId); getTask, updateTask, deleteTask, updateStatus, addLabel, removeLabel, reorderTasks (via task.projectId) | Load project inline before member check |
| bugs.service.js | getTaskAndValidateMember helper (covers getBug, createBug); updateBug, deleteBug (direct bug.task.projectId) | Helper + direct calls |
| checklists.service.js | getTaskAndValidateMember helper (covers all 5 exported functions) | Helper only |
| labels.service.js | getLabels, createLabel (direct projectId); updateLabel, deleteLabel (via label.projectId) | Load project inline before member check |
| time-logs.service.js | getTaskAndValidateMember helper (covers getTimeLogs, startTimer, getTotalTime); stopTimer, updateLog, deleteLog (via log.task.projectId); getProjectTimeLogs (direct projectId) | Helper + direct calls |

## Verification Gate Results

```
grep -r "function getMember" server/src/modules/   → 0 results (PASS)
grep -r "function requireMember" server/src/modules/ → 0 results (PASS)
grep -r "requireSameCompany" server/src/modules/ | grep "await requireSameCompany" → 27 call sites (PASS)
app.use('/api/companies' → FOUND in app.js (PASS)
app.use('/api/teams'     → FOUND in app.js (PASS)
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing coverage] requireSameCompany added to updateBug/deleteBug and stopTimer/updateLog/deleteLog**
- **Found during:** Task 2b
- **Issue:** Plan specified wiring into `getTaskAndValidateMember` helper for bugs/checklists/time-logs, but `bugs.service.js` and `time-logs.service.js` have additional exported functions (`updateBug`, `deleteBug`, `stopTimer`, `updateLog`, `deleteLog`) that access `project` via `bug.task.projectId` or `log.task.projectId` directly — not through the helper. These paths would bypass tenant isolation.
- **Fix:** Added `requireSameCompany` to all such direct-access functions in both files.
- **Files modified:** bugs.service.js, time-logs.service.js
- **Commit:** 4fb6a3e

**2. [Rule 2 - Missing coverage] requireSameCompany added to tasks.service.js reorderTasks**
- **Found during:** Task 2b
- **Issue:** `reorderTasks` iterates over multiple projectIds and checks membership per project, but did not call `requireSameCompany` before the member check.
- **Fix:** Added `prisma.project.findUnique` + `await requireSameCompany(project, userId)` inside the `for` loop before `getProjectMember`.
- **Files modified:** tasks.service.js
- **Commit:** 4fb6a3e

**3. [Rule 1 - Structural correction] getProject → getProjectById**
- **Found during:** Task 2b
- **Issue:** Plan referred to function `getProject` in projects.service.js, but actual function name is `getProjectById`. No `getMembers` function exists either.
- **Fix:** Applied `requireSameCompany` to the actual function `getProjectById` and skipped non-existent `getMembers`.
- **Files modified:** projects.service.js
- **Commit:** 4fb6a3e

## Known Stubs

None. All endpoints are fully wired — no placeholder data, no TODO returns.

## Threat Flags

No new security surface beyond what is documented in the plan's threat model. All T-05-01 through T-05-05 mitigations are implemented as specified.

## Self-Check: PASSED

- server/src/modules/companies/companies.routes.js — EXISTS
- server/src/modules/companies/companies.controller.js — EXISTS
- server/src/modules/companies/companies.service.js — EXISTS
- server/src/modules/teams/teams.routes.js — EXISTS
- server/src/modules/teams/teams.controller.js — EXISTS
- server/src/modules/teams/teams.service.js — EXISTS
- Commits db8c27d, 5f5d0d1, 4fb6a3e — all present in git log
- requireSameCompany in 6 service files — 27 call sites confirmed
- No local getMember/requireMember — 0 results confirmed
