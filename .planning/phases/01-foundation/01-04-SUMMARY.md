---
phase: "01-foundation"
plan: "04"
subsystem: "database-schema"
tags: ["prisma", "migration", "multi-tenant", "company", "team"]
dependency_graph:
  requires: ["01-01", "01-02"]
  provides: ["Company/Team DB tables", "CompanyRole Prisma enum", "Project.companyId FK"]
  affects: ["server/prisma/schema.prisma", "server/prisma/migrations/"]
tech_stack:
  added: []
  patterns: ["Prisma composite PK join tables", "nullable FK for backward-compatible extension"]
key_files:
  created:
    - "server/prisma/migrations/20260418030515_phase1_company_team/migration.sql"
  modified:
    - "server/prisma/schema.prisma"
decisions:
  - "Project.companyId is nullable — legacy projects (companyId=null) remain accessible; requireSameCompany() from 01-01 already handles this case by short-circuiting"
  - "TeamMember and TeamProject use composite PKs (no surrogate id) — join tables with no extra columns follow Prisma best practice"
  - "CompanyMember uses surrogate id (not composite PK) to allow future FK references from other models"
metrics:
  duration: "5m 48s"
  completed: "2026-04-18"
  tasks_completed: 2
  files_modified: 2
---

# Phase 1 Plan 04: Company/Team Schema Migration Summary

Prisma schema extended with five new multi-tenant models and one new enum. Migration `20260418030515_phase1_company_team` applied. Prisma client regenerated. All new models accessible via `prisma.company`, `prisma.companyMember`, `prisma.team`, `prisma.teamMember`, `prisma.teamProject`.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add Company/Team models to schema.prisma | de1844e | server/prisma/schema.prisma |
| 2 | Run phase1_company_team migration | da0d07b | server/prisma/migrations/20260418030515_phase1_company_team/migration.sql |

## What Was Built

### New Prisma Enum
- `CompanyRole` with values `OWNER`, `ADMIN`, `MEMBER` — matches `server/src/lib/enums.js` (created in plan 01-02)

### New Models
| Model | Description | Key Constraints |
|-------|-------------|-----------------|
| `Company` | Top-level tenant entity | `slug` unique index |
| `CompanyMember` | User membership in a Company with role | `@@unique([companyId, userId])`, `@@index([userId])` |
| `Team` | Named team within a Company | Cascade delete from Company |
| `TeamMember` | Composite PK join: team + user | `@@id([teamId, userId])` |
| `TeamProject` | Composite PK join: team + project | `@@id([teamId, projectId])` |

### Schema Extensions
- `Project.companyId String?` — nullable FK to `Company.id` (SET NULL on delete)
- `Project.@@index([companyId])` — performance index for tenant-scoped project queries
- `Project.teams TeamProject[]` — back-relation to TeamProject
- `User.companyMembers CompanyMember[]` — back-relation
- `User.teamMembers TeamMember[]` — back-relation

### Migration Output
```
Migration name:  20260418030515_phase1_company_team
Applied to:      PostgreSQL "sgestion" at localhost:5432
Status:          Database schema is up to date! (6 migrations total)
```

### Migration SQL Summary
```sql
CREATE TYPE "CompanyRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');
ALTER TABLE "Project" ADD COLUMN "companyId" TEXT;
CREATE TABLE "Company" (...);
CREATE TABLE "CompanyMember" (...);
CREATE TABLE "Team" (...);
CREATE TABLE "TeamMember" (...);
CREATE TABLE "TeamProject" (...);
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");
CREATE INDEX "CompanyMember_userId_idx" ON "CompanyMember"("userId");
CREATE UNIQUE INDEX "CompanyMember_companyId_userId_key" ...;
CREATE INDEX "Project_companyId_idx" ON "Project"("companyId");
-- 8 ADD CONSTRAINT ... FOREIGN KEY statements
```

### Prisma Client Verification
```
company: object
companyMember: object
team: object
teamMember: object
teamProject: object
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Stale Prisma DLL tmp files blocked client regeneration**
- **Found during:** Task 2
- **Issue:** Windows EPERM error during `prisma generate` — multiple stale `.tmp36216`, `.tmp44264` etc. files and the locked `query_engine-windows.dll.node` file prevented atomic rename
- **Fix:** Deleted stale `.tmp*` files and the locked DLL from `node_modules/.prisma/client/`, then re-ran `npx prisma generate` successfully
- **Files modified:** None (cleanup of generated artifacts only)
- **Commit:** N/A (no source file change)

## Known Stubs

None. This plan is schema-only — no application code was written.

## Threat Flags

None. All new tables and columns are internal to the database. The companyId nullable FK behavior (T-04-01) was pre-analyzed in the plan's threat model and is mitigated by `requireSameCompany()` from plan 01-01.

## Self-Check: PASSED

- [x] `server/prisma/schema.prisma` modified — confirmed present
- [x] `server/prisma/migrations/20260418030515_phase1_company_team/migration.sql` — confirmed present
- [x] Commit `de1844e` exists (Task 1 — schema edits)
- [x] Commit `da0d07b` exists (Task 2 — migration file)
- [x] `prisma validate` — passes
- [x] `prisma migrate status` — "Database schema is up to date!"
- [x] `prisma.company`, `prisma.team`, etc. — all return `object`
