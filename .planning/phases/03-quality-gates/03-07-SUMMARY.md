---
plan: 03-07
phase: 03-quality-gates
status: complete
completed: 2026-04-18
tasks_total: 2
tasks_done: 2
requirements: [QUAL-01, QUAL-02, QUAL-04, QUAL-05, QUAL-06]
---

## Summary

Wired Phase 3 client components into the application shell. TaskDetail drawer extended with Criterios and DoD tabs. KanbanBoard DONE drag made non-optimistic via DodModal intercept. IN_REVIEW badge added to TaskCard. ProjectSettingsPage extended with Miembros/DoD tab bar and DodTemplateManager with SM-only CRUD and drag-to-reorder.

## What Was Built

### Task 1 — TaskDetail, KanbanBoard, TaskCard

**TaskDetail.jsx:**
- TABS array updated to `['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']`
- Imports AcceptanceCriteria and DefinitionOfDone
- Criterios tab renders `<AcceptanceCriteria taskId task currentMember onRefresh />`
- DoD tab renders `<DefinitionOfDone taskId items currentMember onRefresh />`
- currentMember derived from useProjectStore + useAuthStore (same pattern as ProjectSettingsPage)

**KanbanBoard.jsx:**
- Imports DodModal and dod.api.js
- `dodModalPayload` state added
- handleDragEnd intercepts `targetStatus === 'DONE'`: fetches snapshotted DoD items via `getDodForTask`, sets dodModalPayload, returns early (no optimistic update)
- Non-DONE drags unchanged — remain optimistic
- DodModal rendered at bottom of JSX, onSuccess triggers `fetchTasks(projectId)`

**TaskCard.jsx:**
- IN_REVIEW badge added: `task.status === 'IN_REVIEW'` → "En revisión" in purple (`text-purple-400 bg-purple-500/10`)

### Task 2 — ProjectSettingsPage + DodTemplateManager

**ProjectSettingsPage.jsx:**
- DodTemplateManager imported
- `activeTab` state added (default: 'Miembros')
- Tab bar rendered: Miembros | DoD with indigo active indicator
- Existing member management content wrapped in `{activeTab === 'Miembros' && (...)}`
- DoD tab renders `<DodTemplateManager projectId={projectId} currentMember={currentMember} />`

**DodTemplateManager.jsx (new — client/src/components/project/):**
- Props: `{ projectId, currentMember }`
- `isSM = currentMember?.scrumRole === 'SCRUM_MASTER'`
- Loads template on mount via `dodApi.getTemplate(projectId)`
- SM view: DnD sortable list with drag handle (⠿), group-hover delete, add-item form
- Non-SM view: read-only list + "Solo el Scrum Master puede gestionar la plantilla de DoD."
- Drag reorder: optimistic `arrayMove` + `dodApi.reorderItems`, reverts on error
- Add item: `dodApi.createItem`, refetch
- Delete item: `dodApi.deleteItem`, refetch
- Uses @dnd-kit/sortable pattern from BacklogPage.jsx

## Key Files

| File | Action | Purpose |
|------|--------|---------|
| client/src/components/kanban/TaskDetail.jsx | modified | 7-tab drawer with Criterios + DoD |
| client/src/components/kanban/KanbanBoard.jsx | modified | Non-optimistic DONE drag via DodModal |
| client/src/components/kanban/TaskCard.jsx | modified | IN_REVIEW badge |
| client/src/pages/ProjectSettingsPage.jsx | modified | Miembros/DoD tab bar |
| client/src/components/project/DodTemplateManager.jsx | created | SM-only DoD CRUD with reorder |

## Deviations

None. All must_haves satisfied per plan spec.

## Self-Check: PASSED

- [x] TaskDetail TABS = ['Info', 'Criterios', 'DoD', 'Checklist', 'Bug', 'Tiempo', 'Labels']
- [x] AcceptanceCriteria rendered in Criterios tab with currentMember + task props
- [x] DefinitionOfDone rendered in DoD tab with currentMember prop
- [x] KanbanBoard opens DodModal instead of optimistic moveTask for DONE drags
- [x] Non-DONE drags remain optimistic
- [x] TaskCard shows IN_REVIEW badge when status === 'IN_REVIEW'
- [x] ProjectSettingsPage has Miembros/DoD tab bar
- [x] DodTemplateManager uses @dnd-kit/sortable (useSortable in component)
- [x] isSM check present (SCRUM_MASTER guard)
- [x] reorderItems call present
- [x] "Solo el Scrum Master" non-SM message present

## Checkpoint Required

This plan has `autonomous: false`. Human visual verification required before phase is marked complete.
See checkpoint task in PLAN.md for verification steps.
