---
status: partial
phase: 02-sprint-core
source: [02-VERIFICATION.md]
started: 2026-04-18T17:51:00Z
updated: 2026-04-18T17:51:00Z
---

## Current Test

[awaiting human testing]

## Tests

### 1. TaskDetail storyPoints lock when sprint is ACTIVE
expected: storyPoints input is greyed out with "Bloqueado durante sprint activo" hint when task is in an ACTIVE sprint
result: [pending]
note: defect fixed in this session — sprint relation now included in getTask (commit 1998e96)

### 2. SprintPage empty state — SCRUM_MASTER creates sprint
expected: SM sees "Crear Sprint" CTA in empty state; after creation sprint shows in PLANNING status (board still empty until started)
result: [pending]

### 3. SprintPage empty state — DEVELOPER sees read-only message
expected: DEVELOPER sees "El Scrum Master debe iniciar un sprint para que puedas ver las tareas." with no CTA button
result: [pending]

### 4. SprintHeader non-optimistic lifecycle buttons
expected: "Iniciar Sprint" shows "Iniciando..." and is disabled during server round-trip; UI only updates on success; 409 shows inline error
result: [pending]

### 5. BacklogPage drag-to-reorder (PRODUCT_OWNER only)
expected: drag handle visible for PO, hidden for other roles; optimistic reorder fires immediately; PATCH /backlog/reorder sent
result: [pending]

### 6. ProjectSettingsPage ScrumRole assignment
expected: all members render with ScrumRole badges and dropdowns (OWNER/ADMIN only); changing role fires PATCH to /members/:id/scrum-role
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
