---
phase: 05-productivity-analytics
plan: "02"
subsystem: database-schema
tags: [prisma, schema, analytics, sprint-metrics, postgresql]
dependency_graph:
  requires: [05-01-PLAN.md]
  provides: [SprintMetric table, prisma.sprintMetric client handle]
  affects: [server/prisma/schema.prisma, PostgreSQL sgestion database]
tech_stack:
  added: []
  patterns: [Prisma additive migration, db push, back-relation pattern]
key_files:
  created: []
  modified:
    - server/prisma/schema.prisma
decisions:
  - SprintMetric model uses @@unique([sprintId, userId]) DB-level constraint as primary defense against duplicate snapshots
  - onDelete Cascade on both FKs — sprint and user deletion should propagate to remove their metrics
  - qualityRate and commitmentRate as Float defaulting to 0.0 — safe sentinel when no tasks qualify
metrics:
  duration: "5m 48s"
  completed: "2026-04-20T23:45:44Z"
  tasks_completed: 2
  files_modified: 1
---

# Phase 05 Plan 02: SprintMetric Schema Summary

SprintMetric Prisma model added with @@unique constraint, two Cascade FK relations, and back-relations on Sprint and User; database synchronized via `npx prisma db push` with `prisma.sprintMetric` confirmed as "object".

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add SprintMetric model to schema.prisma and add back-relations | b67a9ce | server/prisma/schema.prisma |
| 2 | Push schema to database and verify Prisma client regenerated | (no new files — db push only) | n/a |

## What Was Built

### SprintMetric Model

Added to `server/prisma/schema.prisma`:

- **7 fields:** `id`, `sprintId`, `userId`, `velocity` (Int), `committed` (Int), `qualityRate` (Float), `commitmentRate` (Float)
- **Constraints:** `@@unique([sprintId, userId])` — prevents duplicate snapshots; `@@index([userId])` — enables O(log n) lookup by developer for cumulative analytics
- **FK relations:** `sprint Sprint @relation(... onDelete: Cascade)` and `user User @relation(... onDelete: Cascade)`
- **Back-relations:** `sprintMetrics SprintMetric[]` added to both `Sprint` model and `User` model

### Database Sync

- `npx prisma db push` completed: "Your database is now in sync with your Prisma schema"
- SprintMetric table created in PostgreSQL `sgestion` database
- Prisma client regenerated from worktree path (worktree has separate schema from main repo during parallel execution)
- `typeof prisma.sprintMetric` → `"object"` confirmed

### Test Results

- 51 existing tests pass (green)
- `analytics.test.js` fails with "Cannot find module analytics.service.js" — expected RED state from Plan 05-01 stubs; analytics module not yet implemented

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Worktree requires its own .env for prisma commands**
- **Found during:** Task 2
- **Issue:** Running `npx prisma db push` from `/d/GitHub/SGestion/server` used the main repo schema (without SprintMetric). The worktree at `/d/GitHub/SGestion/.claude/worktrees/agent-a0c36cf4/server/` had the updated schema but no `.env` file, causing `DATABASE_URL not found` error.
- **Fix:** Copied `/d/GitHub/SGestion/server/.env` to the worktree server directory, then ran all prisma commands from the worktree path.
- **Files modified:** `.env` (worktree only, not tracked)
- **Note:** The `.env` file is git-ignored; this fix is operational only.

**2. [Rule 3 - Blocking] Windows DLL lock prevented initial prisma generate**
- **Found during:** Task 2
- **Issue:** Running `npx prisma generate` from the main server path failed with `EPERM: operation not permitted, rename query_engine-windows.dll.node.tmp* -> query_engine-windows.dll.node`. The server process (PID 70924, nodemon-managed) was holding the DLL file lock.
- **Fix:** The worktree's `prisma db push` (run from the correct worktree path) succeeded and completed the generate step independently, writing to `node_modules/.prisma/client/` without touching the locked DLL in the main repo context.
- **Files modified:** None tracked.

## Known Stubs

None. This plan is purely additive schema + db sync. No UI, no service code.

## Threat Surface Scan

No new network endpoints, auth paths, or file access patterns introduced. The only change is a new PostgreSQL table `SprintMetric` (DDL via `db push`). The `@@unique([sprintId, userId])` constraint directly addresses threat T-05-02-01 (duplicate snapshot rows). No unmitigated threats found.

## Self-Check

### Files Created
- `.planning/phases/05-productivity-analytics/05-02-SUMMARY.md` — this file
- `.env` in worktree server directory (not tracked, operational fix)

### Files Modified
- `server/prisma/schema.prisma` — SprintMetric model + back-relations

### Commits
- `b67a9ce` feat(05-02): add SprintMetric model to schema.prisma with back-relations
