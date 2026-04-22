---
phase: 3
slug: quality-gates
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-18
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest ^4.1.4 |
| **Config file** | none — vitest auto-discovers `server/tests/*.test.js` via `package.json` scripts |
| **Quick run command** | `cd server && npm test` |
| **Full suite command** | `cd server && npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd server && npm test`
- **After every plan wave:** Run `cd server && npm test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** ~15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 01 | 0 | QUAL-04 | T-3-01 | assertDodAcClear returns 422 on incomplete AC | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ W0 | ⬜ pending |
| 3-01-02 | 01 | 0 | QUAL-04 | T-3-02 | assertDodAcClear returns 422 on incomplete DoD | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ W0 | ⬜ pending |
| 3-01-03 | 01 | 0 | QUAL-04 | T-3-03 | All three code paths call same utility | unit | `cd server && npm test -- --grep "QUAL-04"` | ❌ W0 | ⬜ pending |
| 3-02-01 | 02 | 1 | QUAL-01 | — | AC item CRUD requires project membership | unit | `cd server && npm test -- --grep "QUAL-01"` | ❌ W0 | ⬜ pending |
| 3-02-02 | 02 | 1 | QUAL-01 | — | AC items are task-scoped and ordered | unit | `cd server && npm test -- --grep "QUAL-01"` | ❌ W0 | ⬜ pending |
| 3-02-03 | 02 | 1 | QUAL-05 | — | submitForReview transitions task to IN_REVIEW | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ W0 | ⬜ pending |
| 3-02-04 | 02 | 1 | QUAL-05 | — | submitForReview returns 422 if task not in active sprint | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ W0 | ⬜ pending |
| 3-02-05 | 02 | 1 | QUAL-05 | — | submitForReview returns 403 for non-DEVELOPER role | unit | `cd server && npm test -- --grep "QUAL-05"` | ❌ W0 | ⬜ pending |
| 3-02-06 | 02 | 1 | QUAL-06 | T-3-04 | approveReview requires PRODUCT_OWNER role | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ W0 | ⬜ pending |
| 3-02-07 | 02 | 1 | QUAL-06 | — | rejectReview returns task to IN_PROGRESS with reason | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ W0 | ⬜ pending |
| 3-02-08 | 02 | 1 | QUAL-06 | — | rejectReview returns 422 when reason is blank | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ W0 | ⬜ pending |
| 3-02-09 | 02 | 1 | QUAL-06 | — | firstReviewPassedAt set only on first approval | unit | `cd server && npm test -- --grep "QUAL-06"` | ❌ W0 | ⬜ pending |
| 3-03-01 | 03 | 1 | QUAL-02 | — | DoD template CRUD requires SCRUM_MASTER role | unit | `cd server && npm test -- --grep "QUAL-02"` | ❌ W0 | ⬜ pending |
| 3-03-02 | 03 | 1 | QUAL-02 | — | DoD template is unique per project | unit | `cd server && npm test -- --grep "QUAL-02"` | ❌ W0 | ⬜ pending |
| 3-03-03 | 03 | 1 | QUAL-03 | — | startSprint creates TaskDodCompletion for all sprint tasks | unit | `cd server && npm test -- --grep "QUAL-03"` | ❌ W0 | ⬜ pending |
| 3-03-04 | 03 | 1 | QUAL-03 | — | Template change after sprint start does not affect snapshotted records | unit | `cd server && npm test -- --grep "QUAL-03"` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/tests/quality-gate.test.js` — stubs for QUAL-04 (all three assertDodAcClear code paths)
- [ ] `server/tests/acceptance.test.js` — stubs for QUAL-01, QUAL-05, QUAL-06
- [ ] `server/tests/dod.test.js` — stubs for QUAL-02, QUAL-03 (DoD snapshot logic)

*Note: Existing `server/tests/sprints.test.js` needs extension for QUAL-03 startSprint transaction test.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| DoD blocking modal intercepts drag-to-DONE and stays open on 422 | QUAL-04 | Browser interaction — drag-and-drop with modal display | Open sprint board, drag task to DONE with incomplete DoD, verify modal opens and card does not move |
| Rejection reason displayed as inline callout in Criterios tab | QUAL-06 | Visual rendering | Reject a task as PO, reopen as DEVELOPER, verify orange/yellow callout visible in Criterios tab |
| DoD tab drag-to-reorder in Project Settings | QUAL-02 | Browser interaction — @dnd-kit drag | Drag DoD items in Project Settings → DoD tab, verify order persists after refresh |
| Non-optimistic Submit for Review button | QUAL-05 | Network timing — verify button disables during request | Click Submit for Review with network throttled, verify button disabled until server responds |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
