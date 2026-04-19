---
phase: 03-quality-gates
plan: "04"
subsystem: acceptance-criteria
tags: [acceptance-criteria, review-workflow, QUAL-01, QUAL-05, QUAL-06, product-owner, socket]
dependency_graph:
  requires: [03-01, 03-02, 03-03]
  provides:
    - server/src/modules/acceptance/acceptance.routes.js (7 REST endpoints for AC CRUD + review workflow)
    - server/src/modules/acceptance/acceptance.controller.js (Zod-validated handlers)
    - server/src/modules/acceptance/acceptance.service.js (role-gated business logic)
  affects:
    - server/src/app.js
tech_stack:
  added: []
  patterns:
    - "getTaskAndValidateMember helper — requireSameCompany + getProjectMember + requireProjectMember in one call"
    - "Conditional role guard — requireProductOwner when data.passed set, requireNotViewer otherwise"
    - "firstReviewPassedAt immutability — !task.firstReviewPassedAt guard prevents overwrite on re-approval"
    - "State machine enforcement — 403/409/422 Spanish errors for invalid transitions"
key_files:
  created:
    - server/src/modules/acceptance/acceptance.routes.js
    - server/src/modules/acceptance/acceptance.controller.js
    - server/src/modules/acceptance/acceptance.service.js
  modified:
    - server/src/app.js
decisions:
  - "requireProductOwner called on updateItem when data.passed is set — DEVELOPERs cannot self-approve AC"
  - "submitForReview checks scrumRole=DEVELOPER (not project role) — role enum field on ProjectMember"
  - "approveReview returns task to IN_PROGRESS not DONE — PO approves AC, Developer closes to DONE (fires quality gate)"
  - "rejectReview sets rejectionReason on task — displayed as callout in Criterios tab (Phase 3 client work)"
metrics:
  duration: "~2 minutes"
  completed: "2026-04-19"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 1
---

# Phase 3 Plan 04: Acceptance Criteria Module Summary

**One-liner:** Complete acceptance module delivering AC item CRUD (QUAL-01), DEVELOPER submit-for-review flow (QUAL-05), and PO approve/reject review with firstReviewPassedAt immutability (QUAL-06) — all role-gated and socket-wired.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create acceptance module (routes + controller + service) | 709363d | server/src/modules/acceptance/acceptance.routes.js, acceptance.controller.js, acceptance.service.js |
| 2 | Register acceptance routes in server/src/app.js | e13bc4f | server/src/app.js |

## What Was Built

### server/src/modules/acceptance/acceptance.routes.js

Seven routes on a single authenticated router:

- `GET /tasks/:taskId/acceptance` — list AC items for any project member
- `POST /tasks/:taskId/acceptance` — create AC item (non-viewer members)
- `PATCH /acceptance/:itemId` — update description or passed field
- `DELETE /acceptance/:itemId` — remove AC item (non-viewer members)
- `POST /tasks/:taskId/review/submit` — DEVELOPER transitions task to IN_REVIEW
- `POST /tasks/:taskId/review/approve` — PO approves review, returns to IN_PROGRESS
- `POST /tasks/:taskId/review/reject` — PO rejects review with required reason

### server/src/modules/acceptance/acceptance.controller.js

Zod-validated handlers following the checklists.controller.js pattern:

- `createAcSchema`: description string min(1) max(1000)
- `updateAcSchema`: passed boolean optional + description optional
- `rejectSchema`: reason string min(1) max(2000) — enforces non-blank rejection at HTTP layer
- `validate()` helper: wraps safeParse, throws 422 with fieldErrors on failure
- All handlers: async (req, res, next) with try/catch/next pattern
- Status codes: 201 for create, 204 for delete, 200 for all others

### server/src/modules/acceptance/acceptance.service.js

Role-gated service replacing the Plan 01 stubs with full implementations:

**getTaskAndValidateMember helper** — includes sprint status for submitForReview check; calls requireSameCompany + getProjectMember + requireProjectMember in sequence.

**getAcceptanceCriteria** — any project member; returns findMany ordered by order asc.

**createItem** — requireNotViewer; order = count of existing items; creates with passed:false.

**updateItem** — conditional guard: requireProductOwner when data.passed is set (T-3-04-02), requireNotViewer otherwise. Prevents DEVELOPER self-approval of AC.

**deleteItem** — requireNotViewer guard; 404 on missing item.

**submitForReview** — scrumRole === 'DEVELOPER' check (403), active sprint check (422), IN_PROGRESS status check (409); transitions to IN_REVIEW; emits review:submitted.

**approveReview** — requireProductOwner; IN_REVIEW status check (409); firstReviewPassedAt set only when !task.firstReviewPassedAt (immutability guard, T-3-04-05); returns to IN_PROGRESS; emits acceptance:updated.

**rejectReview** — requireProductOwner; IN_REVIEW status check (409); reason?.trim() guard (422 if blank, T-3-04-03); sets rejectionReason; returns to IN_PROGRESS; emits acceptance:updated.

### server/src/app.js

- Import added: `import acceptanceRoutes from './modules/acceptance/acceptance.routes.js'`
- Phase 3 routes section added: `app.use('/api', acceptanceRoutes)`

## Verification Results

```
review/submit in routes: 1 match
review/approve in routes: 1 match
review/reject in routes: 1 match
requireProductOwner in service: 4 matches (import + 3 call sites)
firstReviewPassedAt in service: 2 matches
!task.firstReviewPassedAt guard: 1 match
emitToProject in service: 4 matches (import + 3 call sites)
acceptanceRoutes in app.js: 2 matches (import + registration)

Test suite: 42 passed | 26 todo (68 total)
Test Files: 7 passed | 3 skipped (10)
```

## Deviations from Plan

None — plan executed exactly as written. All three files created with exact patterns from the interfaces block. Permission guards, error messages, and socket events match specification precisely.

## Known Stubs

None — the Plan 01 stubs in acceptance.service.js have been fully replaced with working implementations. No placeholder logic remains.

## Threat Surface Scan

All STRIDE threats in the plan's threat model are mitigated:

| Threat ID | Component | Status |
|-----------|-----------|--------|
| T-3-04-01 | approveReview — requireProductOwner | mitigated — 403 for non-PO callers |
| T-3-04-02 | updateItem(passed=true) — requireProductOwner | mitigated — conditional guard when data.passed is set |
| T-3-04-03 | rejectReview — blank reason | mitigated — reason?.trim() guard (422) + rejectSchema min(1) at Zod layer |
| T-3-04-04 | getAcceptanceCriteria — cross-project | mitigated — requireSameCompany + requireProjectMember as first actions |
| T-3-04-05 | firstReviewPassedAt immutability | mitigated — !task.firstReviewPassedAt guard prevents overwrite |

No new threat surface introduced beyond plan's threat model.

## Self-Check: PASSED

Files verified:
- FOUND: server/src/modules/acceptance/acceptance.routes.js
- FOUND: server/src/modules/acceptance/acceptance.controller.js
- FOUND: server/src/modules/acceptance/acceptance.service.js

Commits verified:
- 709363d: feat(03-04): implement acceptance module with AC CRUD and review workflow
- e13bc4f: feat(03-04): register acceptance routes in app.js

Grep counts verified:
- requireProductOwner in service: 4 matches
- firstReviewPassedAt in service: 2 matches
- !task.firstReviewPassedAt: 1 match
- emitToProject in service: 4 matches
- acceptanceRoutes in app.js: 2 matches (import + use)
