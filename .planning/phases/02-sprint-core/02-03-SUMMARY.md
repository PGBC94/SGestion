---
phase: 02-sprint-core
plan: 03
subsystem: database
tags: [prisma, migration, sprint, schema, sprt-02, partial-unique-index]

# Dependency graph
requires:
  - plan: 02-02
    provides: ScrumRole enum + scrumRole column on ProjectMember already in schema
provides:
  - Sprint model with all required fields in PostgreSQL
  - SprintStatus enum (PLANNING, ACTIVE, COMPLETED) in schema
  - Task extended with sprintId, storyPoints, committedAt, completedAt
  - Partial unique index one_active_sprint_per_project (SPRT-02 atomic enforcement)
  - Task.@@index([projectId, sprintId]) for efficient backlog/sprint queries
  - Sprint.@@index([projectId, status]) for efficient sprint lookups
  - Sprint -> Task FK with onDelete: SetNull (tasks return to backlog on sprint delete)
affects: [02-04, 02-05, 02-06, 02-07, 02-08]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Partial unique index pattern: manually append raw SQL after CREATE TABLE in Prisma migration (Prisma DSL cannot express partial indexes)"
    - "onDelete: SetNull on sprint->task FK ensures deleted sprint returns tasks to backlog, not cascade-deletes them"
    - "migrate dev --create-only then manual SQL append then migrate dev apply — correct sequence for migrations with custom SQL"

key-files:
  created:
    - server/prisma/migrations/20260418152224_add_sprint_model/migration.sql
  modified:
    - server/prisma/schema.prisma
    - server/prisma/migrations/migration_lock.toml

key-decisions:
  - "Partial unique index appended manually to migration SQL after Prisma-generated DDL — SPRT-02 constraint atomic at DB level"
  - "onDelete: SetNull on Task.sprintId FK — sprint deletion returns tasks to backlog (sprintId=null), not cascade-deletes"
  - "Sprint model placed after Project model in schema for readability; Project.sprints relation added"
  - "Prisma client JS regenerated successfully; DLL rename failed (Windows file lock) but is a non-blocking worktree issue"

requirements-completed: [SPRT-01, SPRT-02, SPRT-04, SPRT-05]

# Metrics
duration: 8min
completed: 2026-04-18
---

# Phase 2 Plan 03: Sprint Schema Migration Summary

**Sprint model + SprintStatus enum added to Prisma schema, Task extended with sprintId/storyPoints/committedAt/completedAt, and migration applied with the critical partial unique index `one_active_sprint_per_project WHERE status = 'ACTIVE'` (SPRT-02) confirmed in migration SQL.**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-04-18T15:18:37Z
- **Completed:** 2026-04-18T15:26:xx Z
- **Tasks:** 1
- **Files modified:** 3

## Accomplishments

- Added `SprintStatus` enum (PLANNING, ACTIVE, COMPLETED) to `schema.prisma`
- Added `Sprint` model with: id, projectId, name, goal, startDate, endDate, status, createdAt, updatedAt; `@@index([projectId, status])` for efficient lookups
- Added `Project.sprints Sprint[]` back-relation
- Extended `Task` model with `sprintId String?`, `storyPoints Int?`, `committedAt DateTime?`, `completedAt DateTime?`
- Added `Task.sprint Sprint?` relation with `onDelete: SetNull` (T-2-08 threat mitigation)
- Added `Task.@@index([projectId, sprintId])` alongside existing `@@index([projectId, status])`
- Generated migration with `--create-only`, manually appended the SPRT-02 partial unique index SQL, then applied
- Migration `20260418152224_add_sprint_model` applied — all 8 migrations in sync
- Prisma client JS regenerated with Sprint/SprintStatus types
- Test suite: 38 pass, 5 todo, 0 fail

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add Sprint model + SprintStatus enum + Task extensions, run migration with partial index | `59b59ae` | server/prisma/schema.prisma, server/prisma/migrations/20260418152224_add_sprint_model/migration.sql, migration_lock.toml |

## Files Created/Modified

- `server/prisma/schema.prisma` — SprintStatus enum, Sprint model, Project.sprints relation, Task sprint fields + relation + index
- `server/prisma/migrations/20260418152224_add_sprint_model/migration.sql` — CREATE TYPE SprintStatus, CREATE TABLE Sprint, ALTER TABLE Task (sprint fields), CREATE INDEX, ADD CONSTRAINT, + partial unique index
- `server/prisma/migrations/migration_lock.toml` — migration lock updated

## Decisions Made

- SPRT-02 partial unique index appended manually after Prisma-generated SQL — this is the only safe way to include a `WHERE` clause index since Prisma DSL has no `@@index` equivalent for partial indexes.
- `onDelete: SetNull` chosen for `Task.sprintId` FK — when a Sprint is deleted, tasks get `sprintId = null` (return to backlog), not deleted. This is the correct behavior per SPRT-04 semantics.
- Migration sequence: `--create-only` → manual SQL append → verify → `migrate dev` apply. This ensures the partial index is in the same atomic migration as the table creation.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- **Worktree missing .env:** The worktree did not have a `.env` file (only `.env.example`). Copied from `D:/GitHub/SGestion/server/.env`. This is expected for new worktrees — not a deviation.
- **Prisma client DLL rename failed (Windows):** `prisma generate` could not rename the query engine DLL because it was locked by another process (the main repo server running in the background). The JavaScript client files (`index.js`, `index.d.ts`, etc.) were successfully regenerated — `SprintStatus` and `Sprint` model types confirmed present. The DLL failure is a Windows-only worktree limitation and does not affect the migration or test suite.

## Known Stubs

None — this plan is schema/migration only, no UI or service stubs introduced.

## Threat Surface

| Flag | File | Description |
|------|------|-------------|
| T-2-02 (mitigated) | migration.sql | `CREATE UNIQUE INDEX one_active_sprint_per_project WHERE status = 'ACTIVE'` — atomic DB enforcement of single-active-sprint constraint |
| T-2-08 (mitigated) | schema.prisma | `onDelete: SetNull` on Task.sprintId — sprint deletion returns tasks to backlog, not cascade-deletes |

## Self-Check: PASSED

- [x] `server/prisma/schema.prisma` contains `model Sprint {` (line 135)
- [x] `server/prisma/schema.prisma` contains `enum SprintStatus {` (line 66)
- [x] `server/prisma/schema.prisma` contains `sprintId       String?` inside Task (line 180)
- [x] `server/prisma/schema.prisma` contains `storyPoints    Int?` inside Task (line 181)
- [x] `server/prisma/schema.prisma` contains `onDelete: SetNull` on Sprint-to-Task FK (line 196)
- [x] `server/prisma/schema.prisma` Task model has `@@index([projectId, sprintId])` (line 199)
- [x] Migration file contains `CREATE UNIQUE INDEX one_active_sprint_per_project` (line 38)
- [x] Migration file contains `WHERE status = 'ACTIVE'` (line 40)
- [x] `prisma migrate status` exits 0 — "Database schema is up to date!"
- [x] Test suite: 38 pass, 5 todo, 0 fail
- [x] Commit `59b59ae` exists in git log

---
*Phase: 02-sprint-core*
*Completed: 2026-04-18*
