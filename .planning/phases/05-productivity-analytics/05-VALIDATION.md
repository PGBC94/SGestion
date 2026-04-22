---
phase: 5
slug: productivity-analytics
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-20
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `server/package.json` (vitest scripts) |
| **Quick run command** | `cd server && npm test -- --reporter=verbose analytics` |
| **Full suite command** | `cd server && npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd server && npm test -- --reporter=verbose analytics`
- **After every plan wave:** Run `cd server && npm test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 5-01-01 | 01 | 0 | ANLT-01..05 | — | Wave 0 stubs only | unit | `cd server && npm test -- analytics` | ❌ W0 | ⬜ pending |
| 5-02-01 | 02 | 1 | ANLT-05 | — | SprintMetric rows exist after migration | integration | `cd server && npx prisma db push --accept-data-loss` | ❌ W0 | ⬜ pending |
| 5-03-01 | 03 | 2 | ANLT-01..03, ANLT-05 | — | snapshotSprintMetrics inside tx; metrics correct | unit | `cd server && npm test -- analytics` | ❌ W0 | ⬜ pending |
| 5-04-01 | 04 | 3 | ANLT-01..04 | — | DEVELOPER sees own metrics only; SM/PO sees all | unit | `cd server && npm test -- analytics` | ❌ W0 | ⬜ pending |
| 5-05-01 | 05 | 4 | ANLT-04 | — | AnalyticsPage renders; Sidebar link present | manual | Browser visual check | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `server/src/tests/analytics.test.js` — stubs for ANLT-01..05 (velocity, commitment rate, quality pass rate, snapshot atomicity, role-gating)
- [ ] Wave 0 follows cost.test.js pattern: RED stubs with expected shapes, all fail until service implemented

*Existing vitest infrastructure covers the framework — no new install needed.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| AnalyticsPage renders developer rows table with zeroed values on ACTIVE sprint with no DONE tasks | ANLT-04 | Requires live sprint data; UI rendering | Start sprint, navigate to /analytics, verify rows show 0/0%/0% |
| Grouped bar chart renders correctly with recharts after install | ANLT-04 | Visual rendering; no vitest DOM for recharts | Load page in browser, verify BarChart renders |
| DEVELOPER sees only own row; SM/PO sees all rows | ANLT-01..03 | Role-based UI requires multi-user session | Log in as DEVELOPER, verify single row; log in as SM, verify all rows |
| sprint:metricsSnapshotted socket emit fires on completeSprint | ANLT-05 | Socket.IO requires real WebSocket connection | Complete sprint, verify emit in server logs |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
