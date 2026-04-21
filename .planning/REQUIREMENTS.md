# Requirements: SGestion

**Defined:** 2026-04-17
**Core Value:** A team can run a complete Scrum sprint — create it, plan tasks with acceptance criteria and definition of done, execute, and get an individual productivity breakdown — all in one place.

## v1 Requirements

### Multi-Tenancy

- [x] **TENT-01**: User can create a company/organization as the top-level tenant boundary
- [x] **TENT-02**: Company admin can invite users to the company by email
- [x] **TENT-03**: Company admin can create teams and assign company members to teams
- [x] **TENT-04**: Teams can be assigned to projects within the company
- [x] **TENT-05**: All project data is scoped to its company — cross-company access is blocked server-side

### Scrum Roles

- [x] **ROLE-01**: Project members have Scrum roles: SCRUM_MASTER, PRODUCT_OWNER, DEVELOPER
- [x] **ROLE-02**: Scrum Master can manage sprints and see all productivity metrics
- [x] **ROLE-03**: Product Owner can manage backlog priority and approve Acceptance Criteria
- [x] **ROLE-04**: Developer can work tasks, log time, and submit tasks for AC review
- [x] **ROLE-05**: Role-based permissions enforced server-side for all Scrum actions

### Sprint Lifecycle

- [x] **SPRT-01**: Scrum Master can create a sprint with name, goal, start date, and end date
- [x] **SPRT-02**: Sprint follows PLANNING → ACTIVE → COMPLETED state machine; only one ACTIVE sprint allowed per project at a time
- [x] **SPRT-03**: Scrum Master can start a sprint (PLANNING → ACTIVE) and complete it (ACTIVE → COMPLETED)
- [x] **SPRT-04**: On sprint completion, unfinished tasks are automatically returned to backlog
- [x] **SPRT-05**: Tasks have a story points field used for capacity planning and velocity calculation

### Backlog

- [x] **BKLG-01**: Product Owner can view and manage the ordered product backlog
- [x] **BKLG-02**: Product Owner can drag tasks to reprioritize backlog order
- [x] **BKLG-03**: Product Owner can move tasks from backlog into an active or planned sprint
- [x] **BKLG-04**: Tasks not in any sprint appear in the backlog

### Quality Gates

- [ ] **QUAL-01**: Each task has an Acceptance Criteria checklist with structured items (not free text)
- [ ] **QUAL-02**: Project has a Definition of Done template managed by the Scrum Master
- [ ] **QUAL-03**: DoD template is snapshotted to each task when the sprint starts (retroactive template changes do not affect in-progress tasks)
- [ ] **QUAL-04**: Server blocks task from being set to DONE if any AC or DoD items are incomplete — enforced on all code paths that can set DONE status
- [ ] **QUAL-05**: Developer can submit a task for AC review (status: IN_REVIEW)
- [ ] **QUAL-06**: Product Owner can approve or reject an AC review; rejection returns task to IN_PROGRESS with a reason

### Estimation & Cost

- [ ] **COST-01**: Each task has an estimated hours field set during sprint planning
- [ ] **COST-02**: Actual hours are tracked via existing time logging per task
- [ ] **COST-03**: Company admin can set an hourly rate (with currency) per team member
- [ ] **COST-04**: Project shows estimated cost: sum of (task estimated hours × developer hourly rate) per developer
- [ ] **COST-05**: Project shows actual cost: sum of (logged hours × developer hourly rate) per developer
- [ ] **COST-06**: Cost data (rates and totals) is visible only to SCRUM_MASTER and PRODUCT_OWNER roles — Developers see hours only

### Productivity Analytics

- [x] **ANLT-01**: Per-developer sprint velocity: story points completed vs. story points committed at sprint start
- [x] **ANLT-02**: Per-developer commitment rate: tasks marked DONE / tasks assigned to developer in sprint
- [x] **ANLT-03**: Per-developer quality pass rate: tasks that passed AC review on first submission / total tasks submitted for review
- [x] **ANLT-04**: Combined productivity dashboard per sprint: velocity KPI card, commitment rate KPI card, quality pass rate KPI card, and committed vs. completed bar chart per developer
- [x] **ANLT-05**: Sprint metrics are snapshotted on sprint completion and stored for historical comparison

---

## v2 Requirements

### Reporting

- **REPT-01**: Burndown chart for active sprint (tasks remaining vs. ideal line)
- **REPT-02**: 5-sprint rolling velocity trend per developer
- **REPT-03**: Sprint retrospective auto-summary from metrics
- **REPT-04**: Project-level cost report: estimated vs. actual per sprint

### Notifications

- **NOTF-01**: In-app notification when AC review is submitted or rejected
- **NOTF-02**: In-app notification when assigned to a task
- **NOTF-03**: In-app notification when sprint is started or completed

### Collaboration

- **COLB-01**: Comments on tasks (DB schema already created)
- **COLB-02**: Project chat (DB schema already created)
- **COLB-03**: Avatar upload and user profile management

### Auth Improvements

- **AUTH-01**: OAuth login (Google, GitHub)
- **AUTH-02**: Stricter per-route rate limiting on auth endpoints

---

## Out of Scope

| Feature | Reason |
|---------|--------|
| Billing / paid subscriptions | Free beta; add after product-market fit validated |
| Gantt chart | Not Scrum-native; adds complexity without core value |
| Custom workflow statuses | Scrum statuses are fixed; customization dilutes framework |
| Mobile app | Web-first for beta |
| Slack / GitHub integrations | Post-beta; distraction from core PM value |
| AI estimation | Speculative; manual estimation is Scrum-standard |
| Email notifications | Infrastructure cost; defer until retention is validated |
| Fixed project budget ceiling | Hours × rate covers this use case sufficiently for beta |

---

## Infrastructure Requirements

*(Not user-facing but must ship before new feature modules are added)*

- [x] **INFR-01**: `getMember`/`requireMember` helpers consolidated into `server/src/lib/permissions.js`; all 6 existing service files updated — **hard gate for all other phases**
- [x] **INFR-02**: Database indexes added: `@@index([projectId, status])` on Task, `@@index([sprintId, assigneeId, status])` on Task, `@@index([taskId])` on TimeLog, `@@index([userId])` on ProjectMember
- [x] **INFR-03**: VIEWER project role enforced (currently defined but no permission checks)
- [x] **INFR-04**: Refresh token rotated on use (current security gap)

---

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFR-01 | Phase 1 | Complete |
| INFR-02 | Phase 1 | Complete |
| INFR-03 | Phase 1 | Complete |
| INFR-04 | Phase 1 | Complete |
| TENT-01 | Phase 1 | Complete |
| TENT-02 | Phase 1 | Complete |
| TENT-03 | Phase 1 | Complete |
| TENT-04 | Phase 1 | Complete |
| TENT-05 | Phase 1 | Complete |
| ROLE-01 | Phase 2 | Complete |
| ROLE-02 | Phase 2 | Complete |
| ROLE-03 | Phase 2 | Complete |
| ROLE-04 | Phase 2 | Complete |
| ROLE-05 | Phase 2 | Complete |
| SPRT-01 | Phase 2 | Complete |
| SPRT-02 | Phase 2 | Complete |
| SPRT-03 | Phase 2 | Complete |
| SPRT-04 | Phase 2 | Complete |
| SPRT-05 | Phase 2 | Complete |
| BKLG-01 | Phase 2 | Complete |
| BKLG-02 | Phase 2 | Complete |
| BKLG-03 | Phase 2 | Complete |
| BKLG-04 | Phase 2 | Complete |
| QUAL-01 | Phase 3 | Pending |
| QUAL-02 | Phase 3 | Pending |
| QUAL-03 | Phase 3 | Pending |
| QUAL-04 | Phase 3 | Pending |
| QUAL-05 | Phase 3 | Pending |
| QUAL-06 | Phase 3 | Pending |
| COST-01 | Phase 4 | Pending |
| COST-02 | Phase 4 | Pending |
| COST-03 | Phase 4 | Pending |
| COST-04 | Phase 4 | Pending |
| COST-05 | Phase 4 | Pending |
| COST-06 | Phase 4 | Pending |
| ANLT-01 | Phase 5 | Pending |
| ANLT-02 | Phase 5 | Pending |
| ANLT-03 | Phase 5 | Pending |
| ANLT-04 | Phase 5 | Pending |
| ANLT-05 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 39 total (35 feature + 4 infrastructure)
- Mapped to phases: 39
- Unmapped: 0 ✓

---
*Requirements defined: 2026-04-17*
*Last updated: 2026-04-17 after initial definition*
