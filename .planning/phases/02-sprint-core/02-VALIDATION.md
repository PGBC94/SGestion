---
phase: 2
slug: sprint-core
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-18
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest ^4.1.4 |
| **Config file** | none — `package.json` `"test": "vitest run"` |
| **Quick run command** | `cd server && npm test` |
| **Full suite command** | `cd server && npm test -- --reporter=verbose` |
| **Estimated runtime** | ~5 seconds (24 existing tests pass) |

---

## Sampling Rate

- **After every task commit:** Run `cd server && npm test`
- **After every plan wave:** Run `cd server && npm test -- --reporter=verbose`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** ~5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 2-01-01 | 01 | 1 | ROLE-01 | EoP | `requireScrumMasterOrAbove` throws 403 for DEVELOPER | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-01-02 | 01 | 1 | ROLE-02 | EoP | `requireScrumMasterOrAbove` allows SCRUM_MASTER | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-01-03 | 01 | 1 | ROLE-03 | EoP | `requireProductOwner` allows PO, rejects DEVELOPER/SM | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-01-04 | 01 | 1 | ROLE-05 | EoP | Sprint start returns 403 for DEVELOPER role | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-02-01 | 02 | 1 | SPRT-02 | Tamper | Starting second sprint returns 409 (service check) | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-02-02 | 02 | 1 | SPRT-04 | — | completeSprint sets non-DONE task sprintId to null | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-02-03 | 02 | 1 | SPRT-05 | Tamper | updateTask returns 422 for storyPoints in ACTIVE sprint | unit | `cd server && npm test -- tests/sprints.test.js` | ❌ W0 | ⬜ pending |
| 2-03-01 | 03 | 2 | BKLG-03 | — | moveToSprint sets committedAt timestamp | unit | `cd server && npm test -- tests/backlog.test.js` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/tests/sprints.test.js` — stubs for ROLE-01, ROLE-02, ROLE-03, ROLE-05, SPRT-02, SPRT-04, SPRT-05
- [ ] `server/tests/backlog.test.js` — stubs for BKLG-03 (committedAt set on moveToSprint)
- [ ] Mock pattern: `vi.mock('../src/lib/prisma.js', ...)` — follow existing `server/tests/tenant-isolation.test.js` pattern

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Partial unique index blocks second ACTIVE sprint at DB level | SPRT-02 | Requires live DB; cannot mock Postgres partial index behavior | Start sprint → manually attempt second start via `psql` INSERT with status=ACTIVE; verify unique constraint error |
| Sprint Kanban shows TODO/IN_PROGRESS/IN_REVIEW/DONE only (no BACKLOG column) | D-02 | UI rendering | Open SprintPage in browser; confirm exactly 4 columns, no BACKLOG column visible |
| SprintHeader loading state disables buttons during server round-trip | D-13 | Browser interaction | Click "Iniciar Sprint"; confirm button disabled with "Iniciando..." text; confirm UI only updates on server success |
| BacklogPage drag-to-reorder only available to PRODUCT_OWNER | BKLG-02 | Role-dependent UI | Log in as DEVELOPER; confirm drag handle not visible/interactive; log in as PRODUCT_OWNER; confirm drag works |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
