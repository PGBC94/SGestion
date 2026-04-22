---
status: testing
phase: 03-quality-gates
source: [03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md, 03-04-SUMMARY.md, 03-05-SUMMARY.md, 03-06-SUMMARY.md, 03-07-SUMMARY.md]
started: 2026-04-19T00:00:00Z
updated: 2026-04-19T00:00:00Z
---

## Current Test

number: 10
name: DoD template in Project Settings
status: complete

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running server/client. Start the server from scratch (cd server && node src/index.js or npm run dev). Server boots without errors. A basic API call (e.g. GET /api/health or login) returns a live response. No crashes, no "cannot find module" errors, no DB connection failures.
result: pass

### 2. DONE Gate — AC blocks transition
expected: Open any task that has at least one Acceptance Criteria item not marked as passed. Try to move the task to DONE (via status dropdown or drag). Server should reject with a 422 error message saying AC items are not complete. The task stays in its original column/status.
result: pass

### 3. DONE Gate — DoD blocks transition
expected: Open any task in an active sprint that has DoD items not yet completed. Try to move it to DONE. Server returns 422 saying DoD items are not complete. Task stays in original status.
result: pass

### 4. DodModal on DONE drag
expected: In the Kanban board, drag a task to the DONE column. Instead of moving optimistically, a modal appears ("Marcar como DONE" / DodModal). The modal shows the snapshotted DoD checklist. The "Marcar como DONE" button is disabled until all items are checked. Clicking each checkbox updates it. Once all checked, submitting moves the task to DONE.
result: pass

### 5. Criterios tab in TaskDetail
expected: Open the TaskDetail drawer for any task. A "Criterios" tab should be visible alongside Info, DoD, Checklist, Bug, Tiempo, Labels. Clicking it shows the AC items list. SM/PO can add new items via an input form. Items have checkboxes (only clickable by PO).
result: pass
fix: AppLayout now loads currentProject with full members on every project route — currentMember was always null (BoardPage.jsx was never in routing).

### 6. DoD tab in TaskDetail
expected: Open any task in an active sprint. The "DoD" tab should show snapshotted DoD items with checkboxes. There is a progress bar showing "X de Y ítems completados". Toggling a checkbox calls the server and refreshes. Non-sprint tasks show "No hay ítems de DoD para este sprint."
result: pass

### 7. DEVELOPER submit-for-review flow
expected: Log in as a DEVELOPER. Open a task that is IN_PROGRESS in an active sprint. In the Criterios tab, an "Enviar a revisión" button (indigo) is visible. Clicking it transitions the task to IN_REVIEW. The button disappears and is replaced by an "En revisión" badge (purple). The TaskCard in the board also shows the purple "En revisión" badge.
result: pass
fix: Same root cause as test 5 — currentProject never loaded, currentMember always null. Fixed in AppLayout.

### 8. PO approve/reject review flow
expected: Log in as a PRODUCT_OWNER. Open a task that is IN_REVIEW. In the Criterios tab, Approve and Reject buttons are visible. Approving returns the task to IN_PROGRESS. Rejecting requires entering a reason (button stays disabled until non-empty). After rejection, the task returns to IN_PROGRESS.
result: pass

### 9. Rejection reason callout
expected: After a PO rejects a task with a reason, the DEVELOPER opens that task's Criterios tab. A yellow callout banner is visible at the top showing the rejection reason. The task is back in IN_PROGRESS status.
result: pass

### 10. DoD template in Project Settings
expected: Navigate to Project Settings. Two tabs are visible: "Miembros" and "DoD". Clicking DoD tab shows the DodTemplateManager. As SCRUM_MASTER, you can add items, delete them, and drag to reorder. As any other role, the list is read-only and shows "Solo el Scrum Master puede gestionar la plantilla de DoD."
result: pass
fix: canViewSettings extended to all project members (was restricted to OWNER/ADMIN/SM). Page-level access control remains — SM manages, others read-only.

## Summary

total: 10
passed: 10
issues: 0
skipped: 0
pending: 0

## Gaps

All gaps resolved. Root cause: AppLayout never loaded currentProject with members — BoardPage.jsx existed but was not in App.jsx routing. currentMember was always null for all users. Fixed by loading getProject(id) in AppLayout on id param change.
