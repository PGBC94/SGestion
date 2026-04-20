---
phase: 04-estimation-cost
verified: 2026-04-20T11:15:00Z
status: human_needed
score: 9/9 must-haves verified
overrides_applied: 0
human_verification:
  - test: "CostPage visible columns for DEVELOPER role"
    expected: "Sidebar Costo link visible; table shows exactly 3 columns (Desarrollador, Horas Estimadas, Horas Reales); NO Tarifa/Hora, Costo Estimado, Costo Real columns in DOM; KPI cards absent; network response body contains no hourlyRate, estimatedCost, actualCost keys"
    why_human: "Column DOM presence and network response content require a live browser session with a DEVELOPER-role user"
  - test: "CostPage full 6-column view for SM/PO role"
    expected: "All 6 columns render; KPI cards Costo Estimado Total, Costo Real Total, Horas Estimadas visible; sprint selector defaults to active sprint"
    why_human: "Requires browser session with SM/PO role and an active sprint in the project"
  - test: "ProjectSettingsPage Tarifas tab — rate save flow"
    expected: "Tab visible for OWNER/ADMIN; enter hourly rate and currency, click Guardar tarifa, green Guardado confirmation appears and auto-dismisses after 2 seconds; non-admin sees read-only message"
    why_human: "Interaction state (saving/success/dismiss) requires a live browser session"
  - test: "End-to-end cost update: set rate, log hours, verify CostPage totals"
    expected: "After setting a rate in Tarifas tab and logging hours on a task, CostPage (SM/PO) shows updated estimated and actual cost totals for that developer"
    why_human: "Requires cross-feature interaction: Tarifas tab + time logging + CostPage reload in the same project"
  - test: "estimatedHours field in TaskDetail editable and persisted"
    expected: "TaskDetail drawer shows Horas estimadas input; entering a value and saving updates the stored estimatedHours; CostPage estimated cost column reflects the change"
    why_human: "Field persistence and downstream cost table update require a live browser session"
---

# Phase 4: Estimation & Cost Verification Report

**Phase Goal:** Scrum Masters and Product Owners can see estimated and actual project cost broken down by developer; Developers see hours only.
**Verified:** 2026-04-20T11:15:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| #  | Truth                                                                                         | Status     | Evidence                                                                                                                           |
|----|-----------------------------------------------------------------------------------------------|------------|------------------------------------------------------------------------------------------------------------------------------------|
| 1  | Company admin can set hourly rate per team member (stored via PATCH endpoint)                 | VERIFIED   | `updateMemberRate` in companies.service.js + controller + `PATCH /:companyId/members/:userId/rate` in companies.routes.js          |
| 2  | Task.estimatedHours field exists in schema and is editable in TaskDetail.jsx                 | VERIFIED   | `estimatedHours Float?` in schema.prisma line 180; TaskDetail.jsx lines 227–237 render number input; tasks.controller.js Zod schema accepts it |
| 3  | getCostBreakdown uses prisma.timeLog.groupBy and prisma.task.groupBy (no raw array returns)   | VERIFIED   | cost.service.js lines 24–49: two groupBy calls; zero findMany on timeLog or task                                                   |
| 4  | COST-06: getCostBreakdown strips hourlyRate, estimatedCost, actualCost for DEVELOPER callers  | VERIFIED   | cost.service.js lines 8–10 define `stripCostFields`; lines 95–97 conditionally call it when `member.scrumRole === 'DEVELOPER'`     |
| 5  | requireSameCompany is called BEFORE any data queries in cost.service.js                       | VERIFIED   | cost.service.js line 19: `await requireSameCompany(project, userId)` is called immediately after the 404 null-check on project, before timeLog/task/projectMember/companyMember queries |
| 6  | CostPage.jsx determines column visibility via server response key presence, not role check    | VERIFIED   | CostPage.jsx line 33: `const hasCostData = breakdown.length > 0 && 'estimatedCost' in breakdown[0]`; grep for `scrumRole` returns zero matches in CostPage.jsx |
| 7  | CostPage.jsx is accessible at /projects/:id/cost via App.jsx route                            | VERIFIED   | App.jsx line 14 imports CostPage; line 38: `<Route path="/projects/:id/cost" element={<CostPage />} />`                           |
| 8  | Sidebar.jsx navLinks includes Costo after Tiempo                                              | VERIFIED   | Sidebar.jsx lines 19–20: `{ to: /projects/${project.id}/cost, label: 'Costo' }` present in navLinks array after Tiempo entry      |
| 9  | ProjectSettingsPage.jsx has Tarifas tab with per-member rate form wired to updateMemberRate   | VERIFIED   | ProjectSettingsPage.jsx line 88: tab bar includes 'Tarifas'; handleSaveRate (line 50) calls `costApi.updateMemberRate`; three state vars (rateData/rateSaving/rateMsg) confirmed |

**Score:** 9/9 truths verified (automated/static)

---

### Deferred Items

None — all phase 4 success criteria are addressed in this phase.

---

### Required Artifacts

| Artifact                                                   | Expected                                            | Status      | Details                                                                         |
|------------------------------------------------------------|-----------------------------------------------------|-------------|---------------------------------------------------------------------------------|
| `server/tests/cost.test.js`                                | 8 it() blocks for COST-01 through COST-06           | VERIFIED    | 158 lines; 8 it() calls; all 8 tests pass (vitest run confirmed)                |
| `server/prisma/schema.prisma` (CompanyMember)              | hourlyRate Decimal? @db.Decimal(10,2) + currency    | VERIFIED    | Lines 337–338: exact fields present                                             |
| `server/src/modules/cost/cost.service.js`                  | getCostBreakdown with stripCostFields + groupBy     | VERIFIED    | 99 lines; exports getCostBreakdown; stripCostFields uses destructuring; 2 groupBy calls |
| `server/src/modules/cost/cost.routes.js`                   | authenticate middleware + GET /projects/:id/cost    | VERIFIED    | router.use(authenticate); GET /projects/:projectId/cost registered              |
| `server/src/modules/cost/cost.controller.js`               | getCostQuerySchema (Zod) + getCostBreakdown handler | VERIFIED    | getCostQuerySchema with sprintId z.string().optional(); try/catch/next(err)     |
| `server/src/modules/companies/companies.service.js`        | updateMemberRate function exported                  | VERIFIED    | Lines 113–127; requireCompanyAdmin as first guard                               |
| `server/src/modules/companies/companies.controller.js`     | updateMemberRateSchema + handler                    | VERIFIED    | updateMemberRateSchema: z.number().min(0).max(99999) + z.string().length(3)     |
| `server/src/modules/companies/companies.routes.js`         | PATCH /:companyId/members/:userId/rate              | VERIFIED    | Line 15 confirmed                                                               |
| `server/src/app.js`                                        | Phase 4 route block + costRoutes import             | VERIFIED    | Lines 20 and 79–80: import + app.use('/api', costRoutes)                        |
| `client/src/api/cost.api.js`                               | getCostBreakdown + updateMemberRate exports         | VERIFIED    | 9 lines; both exports present; axios pattern correct                            |
| `client/src/stores/useCostStore.js`                        | Zustand store with fetchBreakdown + breakdownByProject | VERIFIED | 31 lines; fetchBreakdown sets loading, caches by projectId, throws on error; clearProject present |
| `client/src/pages/CostPage.jsx`                            | hasCostData pattern; no scrumRole check; Intl.NumberFormat | VERIFIED | 256 lines; hasCostData on line 33; zero scrumRole references; formatCurrency uses Intl.NumberFormat |
| `client/src/App.jsx`                                       | Route /projects/:id/cost → CostPage                 | VERIFIED    | Import line 14; Route line 38                                                   |
| `client/src/components/layout/Sidebar.jsx`                 | Costo in navLinks                                   | VERIFIED    | Line 20 in navLinks array                                                       |
| `client/src/pages/ProjectSettingsPage.jsx`                 | Tarifas tab + handleSaveRate + rate form            | VERIFIED    | Tab bar line 88; handleSaveRate lines 50–76; per-member inputs and save button  |

---

### Key Link Verification

| From                              | To                                    | Via                                     | Status     | Details                                                                       |
|-----------------------------------|---------------------------------------|-----------------------------------------|------------|-------------------------------------------------------------------------------|
| cost.routes.js                    | cost.controller.getCostBreakdown      | router.get('/projects/:projectId/cost') | WIRED      | costController imported and used                                              |
| cost.controller.js                | cost.service.getCostBreakdown         | costService.getCostBreakdown(...)       | WIRED      | import * as costService; called with projectId, sprintId, req.user.sub        |
| cost.service.getCostBreakdown     | permissions.js requireSameCompany     | line 19 — before data queries           | WIRED      | Called immediately after null check, before all DB queries                    |
| cost.service.getCostBreakdown     | prisma.companyMember.findMany         | filtered to project.companyId           | WIRED      | Line 64: where: { companyId: project.companyId, userId: { in: developerIds } } |
| cost.service.getCostBreakdown     | stripCostFields                       | member.scrumRole === 'DEVELOPER'        | WIRED      | Lines 95–97: conditional call with full breakdown array                       |
| server/src/app.js                 | cost.routes.js                        | import + app.use('/api', costRoutes)    | WIRED      | Lines 20 and 80                                                               |
| companies.routes.js               | companies.controller.updateMemberRate | router.patch(...)                       | WIRED      | Line 15 confirmed                                                             |
| companies.controller.updateMemberRate | companies.service.updateMemberRate | companiesService.updateMemberRate(...)  | WIRED      | Lines 97–102                                                                  |
| CostPage.jsx                      | useCostStore.fetchBreakdown           | useEffect([projectId, selectedSprintId]) | WIRED     | Lines 62–66: fetchBreakdown called in useEffect with both deps                |
| CostPage.jsx                      | useSprintStore.activeSprint           | useEffect([activeSprint])               | WIRED      | Lines 54–58: setSelectedSprintId(activeSprint.id) on load                     |
| useCostStore.fetchBreakdown       | cost.api.getCostBreakdown             | costApi.getCostBreakdown(projectId, sprintId) | WIRED | Line 11                                                                       |
| ProjectSettingsPage Tarifas tab   | cost.api.updateMemberRate             | handleSaveRate → costApi.updateMemberRate | WIRED   | Line 63: costApi.updateMemberRate(companyId, member.userId, { hourlyRate, currency }) |

---

### Data-Flow Trace (Level 4)

| Artifact      | Data Variable       | Source                            | Produces Real Data | Status     |
|---------------|---------------------|-----------------------------------|--------------------|------------|
| CostPage.jsx  | breakdown           | useCostStore.fetchBreakdown       | Yes — live DB via GET /api/projects/:id/cost | FLOWING |
| CostPage.jsx  | hasCostData         | derived from breakdown[0] key check | N/A (derived)    | FLOWING    |
| CostPage.jsx  | selectableSprints   | useSprintStore.sprintsByProject   | Yes — existing sprint store | FLOWING |
| cost.service  | actualMap           | prisma.timeLog.groupBy            | Yes — DB aggregate query | FLOWING |
| cost.service  | estimatedMap        | prisma.task.groupBy               | Yes — DB aggregate query | FLOWING |
| cost.service  | rateMap             | prisma.companyMember.findMany     | Yes — DB query with companyId guard | FLOWING |

---

### Behavioral Spot-Checks

| Behavior                                                    | Command                                                             | Result                           | Status  |
|-------------------------------------------------------------|---------------------------------------------------------------------|----------------------------------|---------|
| All 8 cost unit tests pass                                  | `cd server && npx vitest run tests/cost.test.js`                   | 8/8 passed (374ms)               | PASS    |
| Full test suite — no regressions                            | `cd server && npx vitest run`                                       | 50 passed, 26 todo (8 files)     | PASS    |
| COST-06: CostPage.jsx contains no scrumRole reference       | `grep -c "scrumRole" client/src/pages/CostPage.jsx`                | 0 matches                        | PASS    |
| requireSameCompany called before data queries               | Positional read of cost.service.js                                 | Line 19 (before lines 24–67)     | PASS    |
| Two groupBy calls (no raw findMany on logs/tasks)           | `grep "groupBy" server/src/modules/cost/cost.service.js`           | 2 matches (timeLog + task)        | PASS    |
| Number() conversion on Decimal before arithmetic            | `grep "Number(" server/src/modules/cost/cost.service.js`           | Line 78: `Number(rateMap[pm.userId].rate)` | PASS |
| CostPage at /projects/:id/cost registered in App.jsx        | `grep "projects/:id/cost" client/src/App.jsx`                      | Match on line 38                 | PASS    |
| Sidebar Costo nav link present                              | `grep "'Costo'" client/src/components/layout/Sidebar.jsx`          | Match on line 20                 | PASS    |
| Phase 1 gate: no getMember outside permissions.js           | `grep -r "function getMember" server/src/modules/` (zero results)  | 0 matches                        | PASS    |

---

### Requirements Coverage

| Requirement | Source Plan | Description                                                                 | Status    | Evidence                                                                                                    |
|-------------|-------------|-----------------------------------------------------------------------------|-----------|-------------------------------------------------------------------------------------------------------------|
| COST-01     | 04-01, 04-03, 04-05 | Each task has an estimated hours field editable during sprint planning   | SATISFIED | Task.estimatedHours Float? in schema; TaskDetail.jsx renders input; tasks.controller.js Zod accepts it; cost.service.js reads via task.groupBy |
| COST-02     | 04-03       | Actual hours tracked via time logging; cost module reads from TimeLog       | SATISFIED | cost.service.js uses prisma.timeLog.groupBy({ by: ['userId'], ... _sum: { durationMinutes: true } })        |
| COST-03     | 04-02, 04-05 | Company admin can set hourly rate with currency per team member              | SATISFIED | PATCH /api/companies/:companyId/members/:userId/rate; requireCompanyAdmin guard; Zod validates min(0).max(99999) and length(3) currency; ProjectSettingsPage Tarifas tab |
| COST-04     | 04-03, 04-04 | Project shows estimated cost (estimated hours × rate) per developer          | SATISFIED | cost.service.js line 89: `estimatedCost: estimatedHours * rateNum`; returned for SM/PO callers; CostPage renders Costo Estimado column when hasCostData |
| COST-05     | 04-03, 04-04 | Project shows actual cost (logged hours × rate) per developer                | SATISFIED | cost.service.js line 90: `actualCost: actualHours * rateNum`; returned for SM/PO callers; CostPage renders Costo Real column when hasCostData |
| COST-06     | 04-03, 04-04 | Cost data visible only to SCRUM_MASTER and PRODUCT_OWNER — DEVELOPER sees hours only | SATISFIED | Server: stripCostFields() removes hourlyRate/estimatedCost/actualCost when scrumRole === 'DEVELOPER'; Client: hasCostData check on response key presence — no role check in CostPage.jsx; 2 unit tests verify this behavior |

---

### Anti-Patterns Found

| File                        | Line | Pattern                                      | Severity | Impact  |
|-----------------------------|------|----------------------------------------------|----------|---------|
| None found                  | —    | No TODO/FIXME/placeholder comments detected  | —        | —       |

No stubs, empty handlers, or hardcoded empty arrays found in the phase 4 implementation files. All data paths flow to real DB queries.

---

### Human Verification Required

All automated checks pass. The following behaviors require a live browser session to confirm:

#### 1. DEVELOPER column suppression (COST-06 end-to-end)

**Test:** Log in as a project member with DEVELOPER scrumRole. Navigate to /projects/:id/cost.
**Expected:** Table shows exactly 3 columns: Desarrollador, Horas Estimadas, Horas Reales. No Tarifa/Hora, Costo Estimado, or Costo Real columns appear in the DOM (inspect element). In the browser Network tab, the API response body contains no `hourlyRate`, `estimatedCost`, or `actualCost` keys. No KPI summary cards are rendered.
**Why human:** DOM column count and network response key inspection require a live browser session with the correct role context.

#### 2. SM/PO full 6-column view

**Test:** Log in as SCRUM_MASTER or PRODUCT_OWNER. Navigate to /projects/:id/cost.
**Expected:** All 6 columns render (Desarrollador, Horas Estimadas, Horas Reales, Tarifa/Hora, Costo Estimado, Costo Real). KPI cards (Costo Estimado Total, Costo Real Total, Horas Estimadas) visible. Sprint selector pre-selects active sprint if one exists; switching to "Todos los sprints" updates the table.
**Why human:** Multi-column layout, KPI card rendering, and sprint selector behavior require a live browser session.

#### 3. Tarifas tab — rate save and feedback

**Test:** Log in as project OWNER or ADMIN. Open /projects/:id/settings. Click the Tarifas tab.
**Expected:** Per-member rows appear with $ input, currency select, and "Guardar tarifa" button. Enter a rate (e.g., 75.00) for one developer, select USD, click "Guardar tarifa". Verify green "Guardado" text appears and auto-dismisses after ~2 seconds. Log in as a non-admin — verify Tarifas tab shows "Solo los administradores del proyecto pueden gestionar tarifas." instead of the form.
**Why human:** Save interaction state (loading/success/dismiss) and role-conditional form rendering require a live browser session.

#### 4. End-to-end cost calculation update

**Test:** Using the Tarifas tab, set a rate for one developer. Log time on a task assigned to that developer. Reload /projects/:id/cost as SM.
**Expected:** The developer's actualCost cell shows a non-zero value equal to (logged hours × rate). Estimated cost updates when estimatedHours is changed in TaskDetail.
**Why human:** Cross-feature interaction (Tarifas → time logging → CostPage) and numeric correctness require a live browser session with real data.

#### 5. estimatedHours field persistence in TaskDetail

**Test:** Open a task in an active sprint. Locate the "Horas estimadas" field. Enter a value and save.
**Expected:** The field shows the saved value on reload. The CostPage estimated hours column reflects the change for the assigned developer.
**Why human:** Field persistence and downstream CostPage aggregation require a live browser session.

---

### Gaps Summary

No gaps found. All 9 observable truths are verified against actual code. All artifacts exist and are substantive, wired, and data-flowing. The 5 human verification items are standard acceptance flows that cannot be checked programmatically — they do not represent code deficiencies but require visual confirmation of live browser behavior.

**Security constraint (COST-06) is doubly verified:** server-side stripping confirmed in code (stripCostFields + scrumRole check) AND confirmed passing in 2 dedicated unit tests (tests 6 and 7 in cost.test.js).

---

_Verified: 2026-04-20T11:15:00Z_
_Verifier: Claude (gsd-verifier)_
