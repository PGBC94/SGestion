---
phase: 05-productivity-analytics
plan: "01"
subsystem: analytics-tests
tags: [tdd, testing, analytics, red-state, wave-0]
dependency_graph:
  requires: []
  provides: [analytics-test-contracts]
  affects: [server/tests/analytics.test.js, server/tests/sprints.test.js]
tech_stack:
  added: []
  patterns: [vitest-mock-hoisting, prisma-mock-shape, tdd-red-state]
key_files:
  created:
    - server/tests/analytics.test.js
  modified:
    - server/tests/sprints.test.js
decisions:
  - "6 describe blocks map 1:1 to ANLT-01 through ANLT-05 (ANLT-05 splits into 404 guard and skipDuplicates)"
  - "ANLT-05 sprints.test.js stub uses placeholder expect(true).toBe(true) to stay GREEN in Wave 0 — Wave 2 plan 05-03 replaces with real assertion"
  - "Mock shape extends cost.test.js pattern with sprintMetric.createMany, sprintMetric.findMany, sprint.findUnique"
metrics:
  duration: "~8 minutes"
  completed: "2026-04-20"
  tasks_completed: 2
  files_changed: 2
requirements_satisfied:
  - ANLT-01
  - ANLT-02
  - ANLT-03
  - ANLT-04
  - ANLT-05
---

# Phase 5 Plan 01: TDD Test Stubs Summary

**One-liner:** RED-state analytics test contracts covering velocity, commitment rate, quality rate, role-gate, and snapshot idempotency — 6 describe blocks that fail until Wave 2 implements analytics.service.js.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create analytics.test.js with 6 RED-state test cases | 0edc621 | server/tests/analytics.test.js (created, 172 lines) |
| 2 | Extend sprints.test.js with ANLT-05 snapshot-inside-transaction test | 89b4b72 | server/tests/sprints.test.js (14 lines appended) |

## Verification Results

- `cd server && npm test -- analytics` exits non-zero — RED state confirmed (ERR_MODULE_NOT_FOUND for analytics.service.js)
- `cd server && npm test -- sprints` exits 0 — 13 passing + 1 todo, ANLT-05 placeholder GREEN
- `cd server && npm test` — 51 passed | 26 todo | 1 failed file (analytics.test.js, expected RED)
- `grep -c "describe(" server/tests/analytics.test.js` returns 6
- `grep "ANLT-05" server/tests/sprints.test.js` returns two matches (comment + describe line)

## Test Contract Map

| Req ID | Describe Block | Behavior Tested | Expected State |
|--------|---------------|-----------------|----------------|
| ANLT-01 | snapshotSprintMetrics writes velocity | velocity = SUM storyPoints DONE per developer | RED (Wave 2) |
| ANLT-02 | snapshotSprintMetrics writes commitmentRate | commitmentRate = doneCommitted/committedTasks; 0 when denominator 0 | RED (Wave 2) |
| ANLT-03 | snapshotSprintMetrics uses firstReviewPassedAt | qualityRate from timestamp, not live AC state | RED (Wave 2) |
| ANLT-04 | getSprintAnalytics role-gate | DEVELOPER caller receives only own row | RED (Wave 2) |
| ANLT-05a | getSprintAnalytics 404 | throws 404 when project not found | RED (Wave 2) |
| ANLT-05b | createMany skipDuplicates | called with skipDuplicates: true | RED (Wave 2) |
| ANLT-05 | sprints.test.js placeholder | completeSprint calls snapshot inside tx | GREEN placeholder (Wave 2 replaces) |

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None. This plan's output IS the stubs (test stubs are intentional — Wave 2 satisfies them).

## Threat Flags

None. This plan creates test-only files with no network endpoints, auth paths, file access patterns, or schema changes.

## Self-Check

- [x] `server/tests/analytics.test.js` exists with 172 lines
- [x] `grep -c "describe(" server/tests/analytics.test.js` = 6
- [x] Commits 0edc621 and 89b4b72 exist in git log
- [x] `npm test -- analytics` exits non-zero (RED state verified)
- [x] `npm test -- sprints` exits 0 (GREEN verified)
- [x] No modifications to STATE.md or ROADMAP.md

## Self-Check: PASSED
