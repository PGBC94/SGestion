# Phase 3: Quality Gates — Context

**Gathered:** 2026-04-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 3 delivers: Acceptance Criteria per task, Definition of Done template per project, server-side DONE gate enforcement across all three code paths, and AC review workflow (submit → approve/reject). Tasks cannot be marked DONE without all AC and DoD items confirmed — enforced at the DB layer, not just the client.

New capabilities only — no Phase 2 code is removed. Phase 2's `sprints.service.startSprint()` is extended to snapshot DoD items.

</domain>

<decisions>
## Implementation Decisions

### AC in TaskDetail

- **D-01:** Acceptance Criteria get their own tab in `TaskDetail` — label: **Criterios** (consistent with Spanish UI). This is the 6th tab alongside Info, Checklist, Bug, Tiempo, Labels.
- **D-02:** AC items follow the same visual pattern as `ChecklistSection.jsx` (list + checkbox-style toggle) but with pass/fail semantics instead of done/undone. The toggle is PO-only — DEVELOPERs can view but not mark pass/fail.
- **D-03:** "Submit for Review" button lives in the Criterios tab, visible to DEVELOPER role only. Non-optimistic — waits for server before updating status. Button only active when task is in an active sprint.

### DoD in TaskDetail

- **D-04:** DoD items get their own tab in `TaskDetail` — label: **DoD**. Developers can see snapshotted items and mark them complete at any time during the sprint (not just at the DONE transition). This gives visibility without forcing the modal as the only interaction point.
- **D-05:** Before any DONE transition (drag-to-DONE or status change), a **blocking modal** appears listing all DoD items with their completion state. Developer can tick uncomplete items from within the modal. Submitting the modal sends the status update — server is the authority. 422 rejection reason is displayed prominently inside the modal (not a toast). Card/status does not update until server confirms.

### DoD Template Management

- **D-06:** The project DoD template is managed in **Project Settings → new "DoD" tab** (SCRUM_MASTER only). The Members tab is already there from Phase 2; DoD becomes the second tab.
- **D-07:** DoD items in the template are **ordered** — SM can drag-to-reorder using existing `@dnd-kit/sortable` pattern. Order is preserved when snapshotted to `TaskDodCompletion` records at sprint start.

### Review Workflow UX

- **D-08:** **Submit for Review:** Developer clicks "Submit for Review" button in the Criterios tab → task status changes to IN_REVIEW. Non-optimistic — server must confirm before UI updates.
- **D-09:** **PO approve/reject:** When PO opens a task in IN_REVIEW status, the Criterios tab shows **Approve** and **Reject** buttons alongside the AC items. No separate review queue page.
- **D-10:** **Rejection reason:** Required text input when PO clicks Reject. After rejection, task returns to IN_PROGRESS. The rejection reason is displayed as an inline callout/banner in the Criterios tab when the Developer re-opens the task.

### DONE Gate Behavior

- **D-11:** The DONE gate (`assertDodAcClear`) fires on all three server code paths: `updateStatus()`, `updateTask()` (when body includes `status`), `reorderTasks()` (when destination is DONE). No exceptions. Returns HTTP 422 with a descriptive message.
- **D-12:** Drag-to-DONE via Kanban is **non-optimistic** — card must not move until server confirms. On 422, card stays in its original column and the DoD modal re-opens (or a prominent error is shown inline on the card).

### Claude's Discretion

- Location of `assertDodAcClear` utility — `server/src/lib/quality-gate.js` vs extending `permissions.js`. Planner decides.
- AC item ordering (creation-order vs draggable) — deferred to planner; task description suggests simple `order` field but no drag requirement specified.
- `firstReviewPassedAt` field recording — recorded inside `acceptance.service.markPassed()` when all AC are first marked passed (used by Phase 5 analytics). Planner specifies exact logic.
- Socket.IO events (`acceptance:updated`, `review:submitted`) — standard `emitToProject` pattern, planner wires them.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning & Requirements
- `.planning/ROADMAP.md` §Phase 3 — Full technical task list, success criteria, risks/pitfalls, 3 DONE code paths constraint
- `.planning/REQUIREMENTS.md` — QUAL-01..06 acceptance criteria
- `.planning/STATE.md` — Key decisions table (locked constraints), pitfall list

### Critical Constraints
- `CLAUDE.md` — `assertDodAcClear` three-code-path requirement (QUAL-04), DoD snapshot timing (QUAL-03), non-optimistic DONE drag, PO-only AC confirmation, quality gate is the product differentiator

### Existing Code (must read before planning)
- `server/src/modules/tasks/tasks.service.js` — All three DONE code paths: `updateStatus()`, `updateTask()`, `reorderTasks()`. Gate must be inserted into each.
- `server/src/modules/sprints/sprints.service.js` — `startSprint()` contains the TODO for DoD snapshot. `completeSprint()` has Phase 5 placeholder.
- `server/src/lib/permissions.js` — `requireProductOwner`, `requireScrumMaster` guards ready to use for AC and DoD endpoints.
- `client/src/components/kanban/TaskDetail.jsx` — Tab structure to extend with Criterios and DoD tabs.
- `client/src/components/kanban/ChecklistSection.jsx` — Visual/interaction pattern to reuse for AC items.
- `client/src/pages/ProjectSettingsPage.jsx` — Add DoD tab alongside existing Members tab.
- `client/src/constants/enums.js` — Add any new enum values here.
- `server/src/lib/enums.js` — Mirror new enum values here simultaneously.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ChecklistSection.jsx`: list + checkbox + add/delete — AC component (`AcceptanceCriteria.jsx`) follows this pattern with pass/fail toggle instead of completed toggle
- `@dnd-kit/sortable`: already wired in `BacklogPage.jsx` — DoD template reorder uses same pattern
- `TaskDetail.jsx` tab array: `['Info', 'Checklist', 'Bug', 'Tiempo', 'Labels']` → extend to `['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']`
- `SprintHeader.jsx` non-optimistic pattern — same approach for Submit/Approve/Reject buttons
- `emitToProject` wrapper: established pattern for all Socket.IO emits

### Established Patterns
- Module: `routes → controller → service` in `server/src/modules/<feature>/`
- Authorization: first call in every exported service function = appropriate guard from `permissions.js`
- Zod validation in controllers, no client-side runtime validation
- Spanish error messages in service throws (consistent with existing code)
- Non-optimistic transitions: await server confirm before updating Zustand store

### Integration Points
- `tasks.service.js` — insert `assertDodAcClear` calls in `updateStatus()`, `updateTask()`, `reorderTasks()`
- `sprints.service.startSprint()` — replace TODO comment with actual `TaskDodCompletion` snapshot inside transaction
- `server/src/app.js` — register `/api/acceptance` and `/api/dod` routes
- `ProjectSettingsPage.jsx` — add DoD tab
- `TaskDetail.jsx` — add Criterios and DoD tabs

### Schema State at Phase 3 Start
- Task has: `sprintId`, `storyPoints`, `committedAt`, `completedAt`, `order`, `status` (includes IN_REVIEW)
- No `AcceptanceCriteria`, `DodTemplate`, `DodItem`, `TaskDodCompletion` models yet
- No `firstReviewPassedAt` field on Task
- Sprint model exists with PLANNING/ACTIVE/COMPLETED lifecycle

</code_context>

<specifics>
## Specific Ideas

- TaskDetail tab order: Info, Criterios, DoD, Checklist, Bug, Tiempo, Labels (AC and DoD adjacent for discoverability)
- DoD blocking modal: shows before DONE transition from both drag (KanbanBoard) and status dropdown (TaskDetail Info tab). If all DoD items already complete, modal can be skipped (or confirm-only). If incomplete, items are ticked inline before submit.
- Rejection banner: styled as a yellow/orange callout in Criterios tab, persists until task is re-submitted for review

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 03-quality-gates*
*Context gathered: 2026-04-18*
