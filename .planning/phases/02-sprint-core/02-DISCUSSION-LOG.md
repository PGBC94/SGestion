# Phase 2: Sprint Core — Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-18
**Phase:** 02-sprint-core
**Areas discussed:** Board/Sprint view split, Navigation structure, Scrum role assignment UI, Backlog → Sprint move UX

---

## Board/Sprint View Split

| Option | Description | Selected |
|--------|-------------|----------|
| BoardPage becomes SprintPage | BoardPage gets renamed/repurposed to show only active sprint tasks. BACKLOG column disappears from Kanban. | ✓ |
| Keep BoardPage as-is, add SprintPage | BoardPage stays exactly as-is. SprintPage is a new separate route. | |
| Single page with sprint/backlog toggle | One page with a tab or toggle between sprint Kanban and backlog list. | |

**User's choice:** BoardPage becomes SprintPage

---

| Option | Description | Selected |
|--------|-------------|----------|
| Retire BACKLOG as Kanban column | Sprint Kanban shows TODO → DONE only. Backlog = tasks where sprintId=null. | ✓ |
| Keep BACKLOG as a column in sprint Kanban | Sprint Kanban retains BACKLOG column for mid-sprint de-scoping. | |

**User's choice:** Retire BACKLOG as Kanban column

---

| Option | Description | Selected |
|--------|-------------|----------|
| Empty state with 'Start a sprint' CTA | SprintPage shows placeholder + create/start button when no active sprint. | ✓ |
| Redirect to BacklogPage | Auto-redirect to backlog if no active sprint. | |

**User's choice:** Empty state with 'Start a sprint' CTA

---

## Navigation Structure

| Option | Description | Selected |
|--------|-------------|----------|
| Sprint, Backlog, Bugs, Tiempo | Replace 'Tablero' with 'Sprint', add 'Backlog'. 4 links total. | ✓ |
| Tablero (renamed Sprint), Backlog, Bugs, Tiempo | Rename 'Tablero' to 'Sprint' in-place, add 'Backlog' below it. | |

**User's choice:** Sprint, Backlog, Bugs, Tiempo

---

| Option | Description | Selected |
|--------|-------------|----------|
| Static links only | Just nav links. Sprint name/goal on SprintPage header. | ✓ |
| Show sprint name under Sprint link | Active sprint name shown as sub-text under the Sprint link. | |

**User's choice:** Static links only

---

## Scrum Role Assignment UI

| Option | Description | Selected |
|--------|-------------|----------|
| Project Settings page | New route /projects/:id/settings with Members tab + scrumRole dropdowns. | ✓ |
| Inline on SprintPage header | Team section on SprintPage header shows members with role dropdowns. | |
| Members modal on project header | 'Members' button opens modal with member list + role dropdowns. | |

**User's choice:** Project Settings page

---

| Option | Description | Selected |
|--------|-------------|----------|
| Project OWNER and ADMIN (ProjectRole) | Uses existing ProjectRole permission system for role assignment. | ✓ |
| Only SCRUM_MASTER (scrumRole) | Only a user with scrumRole=SCRUM_MASTER can change roles. | |

**User's choice:** Project OWNER and ADMIN (ProjectRole)

---

## Backlog → Sprint Move UX

| Option | Description | Selected |
|--------|-------------|----------|
| Per-card 'Add to sprint' button | Each backlog card has a button/dropdown to move it to the sprint. | ✓ |
| Drag from backlog list into sprint panel | Split panel view: backlog left, sprint right. Drag across panels. | |

**User's choice:** Per-card 'Add to sprint' button

---

| Option | Description | Selected |
|--------|-------------|----------|
| Vertical drag-and-drop list | Backlog as vertical sortable list using @dnd-kit/sortable. | ✓ |
| Up/Down arrow buttons | Arrow buttons on each card to move up/down in priority. | |

**User's choice:** Vertical drag-and-drop list

---

## Claude's Discretion

- Sprint create form layout and validation UX
- Backlog task card information density
- Sprint history / COMPLETED sprint list UI (out of Phase 2 scope)

## Deferred Ideas

None
