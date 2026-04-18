# Phase 3: Quality Gates — Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-18
**Phase:** 03-quality-gates
**Areas discussed:** AC + DoD in TaskDetail, DoD template management, Review workflow UX

---

## AC + DoD in TaskDetail

| Option | Description | Selected |
|--------|-------------|----------|
| New tab: Criterios | Follows existing tab pattern, reuses ChecklistSection visuals with pass/fail toggle | ✓ |
| Inline in Info tab | Simpler but crowds Info tab, doesn't follow tab pattern | |
| You decide | Claude picks approach | |

**User's choice:** New tab "Criterios" (6th tab in TaskDetail)

---

| Option | Description | Selected |
|--------|-------------|----------|
| Blocking modal | Modal before DONE transition; ticking items inline; 422 shown inside modal | ✓ |
| DoD tab in TaskDetail | Always-visible tab; less obvious gate | |

**User's choice:** Blocking modal before any DONE transition

---

| Option | Description | Selected |
|--------|-------------|----------|
| No — modal only | Keeps TaskDetail clean | |
| Yes — DoD tab for visibility | Developers see snapshotted items and can mark complete at any time | ✓ |

**User's choice:** DoD gets its own "DoD" tab in TaskDetail (in addition to the blocking modal)

---

## DoD Template Management

| Option | Description | Selected |
|--------|-------------|----------|
| Project Settings — new DoD tab | Add tab alongside existing Members tab (SM-only write) | ✓ |
| Inline on SprintPage | Contextual but SprintPage already busy | |
| You decide | Claude picks location | |

**User's choice:** Project Settings page, new DoD tab

---

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — ordered list | SM can drag-to-reorder, uses existing @dnd-kit/sortable | ✓ |
| No — unordered | Simpler; creation order only | |

**User's choice:** Ordered, drag-to-reorder in template

---

## Review Workflow UX

| Option | Description | Selected |
|--------|-------------|----------|
| Button in Criterios tab | "Submit for Review" in AC tab, non-optimistic, active only in active sprint | ✓ |
| Status dropdown on TaskCard | IN_REVIEW as selectable status on card | |

**User's choice:** Submit button in Criterios tab

---

| Option | Description | Selected |
|--------|-------------|----------|
| Criterios tab in TaskDetail | Approve/Reject buttons appear for PO in the AC tab when task is IN_REVIEW | ✓ |
| Separate review queue page | New page listing all IN_REVIEW tasks | |

**User's choice:** Approve/Reject in Criterios tab (no separate queue)

---

| Option | Description | Selected |
|--------|-------------|----------|
| Inline in Criterios tab | Rejection reason shown as persistent callout/banner in AC tab | ✓ |
| Toast notification only | Shown at rejection moment, not persisted | |

**User's choice:** Inline callout in Criterios tab, persists until re-submission

---

## Claude's Discretion

- Location of `assertDodAcClear` utility (separate file vs extending permissions.js)
- AC item ordering (creation-order vs draggable)
- `firstReviewPassedAt` recording logic
- Socket.IO event wiring

## Deferred Ideas

None.
