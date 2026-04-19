---
phase: 03-quality-gates
plan: "06"
subsystem: client-quality-gates-components
tags: [acceptance-criteria, dod, review-workflow, QUAL-01, QUAL-04, QUAL-05, QUAL-06, react, tailwind]
dependency_graph:
  requires: [03-04, 03-05]
  provides:
    - client/src/api/acceptance.api.js (7 exports — full AC CRUD + review workflow API calls)
    - client/src/api/dod.api.js (7 exports — full DoD template + task completion API calls)
    - client/src/components/task/AcceptanceCriteria.jsx (Criterios tab component)
    - client/src/components/task/DefinitionOfDone.jsx (DoD tab component)
    - client/src/components/task/DodModal.jsx (blocking pre-DONE modal)
  affects:
    - client/src/components/kanban/TaskDetail.jsx (Plan 07 — consumes AcceptanceCriteria + DefinitionOfDone tabs)
    - client/src/components/kanban/KanbanBoard.jsx (Plan 07 — invokes DodModal on DONE drag)
tech_stack:
  added: []
  patterns:
    - "Non-optimistic review actions — await server before calling onRefresh(), no Zustand state patch"
    - "PO-only AC toggle — disabled={!isPO} + handleToggle guard; server enforces requireProductOwner"
    - "DEVELOPER-only Submit for Review — isDev + isInProgress + isInActiveSprint guard"
    - "Rejection callout banner — yellow-500/10 bg when task.rejectionReason is truthy"
    - "DodModal local item state — optimistic checkbox for responsiveness, non-optimistic submit for DONE gate"
    - "allComplete CTA gate — DodModal submit button disabled until every item.completed is true"
    - "err.response?.data?.error pattern — server 422 message surfaced inline in modal error zone"
    - "rejectReason.trim() required — Confirmar rechazo button disabled when empty (T-3-06-03)"
key_files:
  created:
    - client/src/api/acceptance.api.js
    - client/src/api/dod.api.js
    - client/src/components/task/AcceptanceCriteria.jsx
    - client/src/components/task/DefinitionOfDone.jsx
    - client/src/components/task/DodModal.jsx
  modified: []
decisions:
  - "DodModal local state uses optimistic toggle for individual DoD item checkboxes (fire-and-forget) but non-optimistic submit for the DONE transition — UX responsiveness without compromising gate integrity"
  - "AcceptanceCriteria handles both isDev+isInReview (static badge) and isPO+isInReview (approve/reject buttons) — single component covers all role views per IC-01"
  - "DefinitionOfDone has no local state — items are snapshotted server-side, only toggle calls server then onRefresh()"
metrics:
  duration: "~2 minutes"
  completed: "2026-04-19"
  tasks_completed: 2
  tasks_total: 2
  files_created: 5
  files_modified: 0
---

# Phase 3 Plan 06: Client API Layer + Task Components Summary

**One-liner:** Client acceptance and DoD API files plus AcceptanceCriteria, DefinitionOfDone, and DodModal components — role-conditional UI with PO-only pass/fail, DEVELOPER-only review submission, non-optimistic review actions, and server-authority DONE gate via 422 inline display.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create acceptance.api.js and dod.api.js | 26689fe | client/src/api/acceptance.api.js, client/src/api/dod.api.js |
| 2 | Create AcceptanceCriteria.jsx, DefinitionOfDone.jsx, and DodModal.jsx | 948ca24 | client/src/components/task/AcceptanceCriteria.jsx, client/src/components/task/DefinitionOfDone.jsx, client/src/components/task/DodModal.jsx |

## What Was Built

### client/src/api/acceptance.api.js

Seven exports following the checklists.api.js pattern:
- `getAcceptanceCriteria(taskId)` — GET /tasks/:taskId/acceptance
- `createItem(taskId, data)` — POST /tasks/:taskId/acceptance
- `updateItem(itemId, data)` — PATCH /acceptance/:itemId (PO pass/fail or description update)
- `deleteItem(itemId)` — DELETE /acceptance/:itemId
- `submitForReview(taskId)` — POST /tasks/:taskId/review/submit (DEVELOPER transitions to IN_REVIEW)
- `approveReview(taskId)` — POST /tasks/:taskId/review/approve (PO returns to IN_PROGRESS)
- `rejectReview(taskId, data)` — POST /tasks/:taskId/review/reject (PO with required reason)

### client/src/api/dod.api.js

Seven exports following the checklists.api.js pattern:
- `getTemplate(projectId)` — GET /projects/:projectId/dod
- `createItem(projectId, data)` — POST /projects/:projectId/dod/items
- `updateItem(itemId, data)` — PATCH /dod/items/:itemId
- `deleteItem(itemId)` — DELETE /dod/items/:itemId
- `reorderItems(projectId, updates)` — PATCH /projects/:projectId/dod/reorder
- `getDodForTask(taskId)` — GET /tasks/:taskId/dod
- `toggleCompletion(taskId, dodItemId, data)` — PATCH /tasks/:taskId/dod/:dodItemId

### client/src/components/task/AcceptanceCriteria.jsx

Props: `{ taskId, items, onRefresh, currentMember, task }`

Role-conditional rendering:
- **Rejection callout banner** — yellow-500/10 background, visible when `task.rejectionReason` truthy
- **AC items list** — checkbox `disabled={!isPO}`, `accent-indigo-500` when PO; `bg-green-500/5` row bg when passed; `text-green-400` text when passed
- **Add item form** — visible to PO and SM (`canAddItems`)
- **DEVELOPER + IN_PROGRESS + active sprint** — "Enviar a revisión" button (bg-indigo-600, min-h-[44px])
- **DEVELOPER + IN_REVIEW** — static "En revisión" badge (text-purple-400 bg-purple-500/10)
- **PO + IN_REVIEW** — Approve button (bg-indigo-600) + Reject button (border-red-500 text-red-400); reject expands inline reason input with "Confirmar rechazo" disabled until non-empty
- All review actions non-optimistic; errors displayed inline as `text-sm text-red-400 mt-1`

### client/src/components/task/DefinitionOfDone.jsx

Props: `{ taskId, items, onRefresh, currentMember }`

- Empty state when items.length === 0: "No hay ítems de DoD para este sprint."
- Progress summary: "X de Y ítems completados" (`text-xs text-gray-500`)
- Progress bar: `h-1.5 bg-gray-700 rounded-full` with `bg-green-500 transition-all` inner
- Items list: `accent-green-500` when completed, `accent-indigo-500` when not; `text-green-400` text when completed
- Toggle handler calls `dodApi.toggleCompletion()` then `onRefresh()` — no local optimistic state (items are server-authoritative snapshots)

### client/src/components/task/DodModal.jsx

Props: `{ task, dodItems, onClose, onSuccess }`

- Local `items` state initialized from `dodItems` prop
- Inline checkbox toggle: optimistic local update + fire-and-forget `dodApi.toggleCompletion` (non-critical for pre-submission ticking)
- `allComplete` derived — CTA button `disabled={!allComplete || loading}`
- `handleSubmit`: calls `tasksApi.updateTaskStatus(task.id, 'DONE')` — server fires `assertDodAcClear`; 422 error shown in `bg-red-500/10 border-red-500/20` error zone
- "Dejar sin cambios" dismisses without state change
- "Marcar como DONE" CTA: `bg-indigo-600 min-h-[44px]`, shows "Completando..." while loading

## Deviations from Plan

None — plan executed exactly as written. All five files created with exact patterns from the interfaces block. Role guards, UI colors, copy, and interaction patterns match UI-SPEC and CONTEXT.md decisions precisely.

## Known Stubs

None — all five files implement their full intended functionality. The `placeholder` HTML attributes on input fields are standard UX affordances, not code stubs.

## Threat Surface Scan

All STRIDE threats in the plan's threat model are handled:

| Threat ID | Component | Status |
|-----------|-----------|--------|
| T-3-06-01 | AcceptanceCriteria.jsx toggle | accepted — `disabled={!isPO}` is UX-only; server-side requireProductOwner is enforcement layer |
| T-3-06-02 | DodModal.jsx submit | accepted — `allComplete` is UX-only; `assertDodAcClear` fires server-side on every DONE update; 422 propagates to modal error zone |
| T-3-06-03 | AcceptanceCriteria.jsx reject reason | mitigated — "Confirmar rechazo" button `disabled={reviewLoading \|\| !rejectReason.trim()}` — matches server-side z.string().min(1) |

No new threat surface introduced beyond plan's threat model.

## Self-Check: PASSED

Files verified:
- FOUND: client/src/api/acceptance.api.js
- FOUND: client/src/api/dod.api.js
- FOUND: client/src/components/task/AcceptanceCriteria.jsx
- FOUND: client/src/components/task/DefinitionOfDone.jsx
- FOUND: client/src/components/task/DodModal.jsx

Commits verified:
- FOUND: 26689fe (feat(03-06): create acceptance.api.js and dod.api.js client API files)
- FOUND: 948ca24 (feat(03-06): create AcceptanceCriteria, DefinitionOfDone, and DodModal components)
