---
quick_id: "260423"
slug: sprintpage-planning-fix
status: complete
date: 2026-04-23
commit: 6815d75
---

## What Was Done

Fixed two bugs in `client/src/pages/SprintPage.jsx`.

**Bug 1 — Invisible sprint after creation:**
`SprintPage` only rendered when `activeSprint !== null`. After `createSprint` returned a sprint
with status `PLANNING`, the store updated `sprintsByProject` but not `activeSprint` (correct —
only ACTIVE sprints set activeSprint). Page stayed on empty state; sprint appeared unsaved.

Fix: subscribe to `sprintsByProject`, derive `planningSprint`. Added render path:
`!activeSprint && planningSprint` → shows SprintHeader with "Iniciar Sprint" (SM only) +
message "Sprint en planificación. Agrega tareas desde el Backlog y luego inicia el sprint."

**Bug 2 — PRODUCT_OWNER can't see "Crear Sprint" button:**
Button gated on `isScrumMaster`. Backend uses `requireScrumMasterOrAbove` (SM or PO).

Fix: added `isScrumMasterOrPO`, used for create button. `isScrumMaster` still gates
"Iniciar Sprint" / "Completar Sprint" in SprintHeader (correct — only SM can start/complete).

**Refactor:** Extracted duplicate `createModal` JSX into a variable shared across the
planning-sprint and empty-state render paths.

## Files Changed

- `client/src/pages/SprintPage.jsx`
