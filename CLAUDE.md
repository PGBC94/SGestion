# SGestion — Claude Instructions

## What This Project Is

Scrum-focused project management SaaS. Multi-tenant (Company → Projects → Teams). Teams run full sprints with enforced quality gates (AC + DoD block DONE server-side) and per-developer productivity analytics.

**Stack:** Node.js + Express + Prisma + PostgreSQL (server) / React 19 + Vite + Tailwind + Zustand (client). Railway deployment. No TypeScript — JavaScript only.

## Planning System

All planning lives in `.planning/`. Read these before working:

- `.planning/STATE.md` — current phase, position, key decisions (read this first every session)
- `.planning/ROADMAP.md` — all 5 phases with technical tasks, success criteria, and pitfalls
- `.planning/REQUIREMENTS.md` — 39 v1 requirements with phase traceability
- `.planning/research/PITFALLS.md` — 14 pitfalls; 5 are critical and will cause rewrites if ignored

## Architecture Rules

**Module pattern (server):** `routes → controller → service`. Every new feature gets its own module in `server/src/modules/<feature>/`.

**Authorization pattern:** Every exported service function must call the appropriate guard from `server/src/lib/permissions.js` as its first action. Never inline membership checks.

**Tenant isolation:** Every service accepting a `projectId` must call `requireSameCompany(project, requestingUser)`. Project membership alone does not prove company boundary.

**Analytics:** Use Prisma aggregate queries (`groupBy`, `aggregate`). Never fetch raw arrays and filter in JavaScript — this is the `TimePage.jsx` anti-pattern.

**Socket.IO:** Emit via `emitToProject(projectId, event, data)` wrapper. Room name is always `project:${projectId}`. Wire emits inside service functions after DB writes.

**Enums:** All new enum values go in `server/src/lib/enums.js` AND `client/src/constants/enums.js` in the same migration. Prisma schema is authoritative source; manual mirroring required (no shared packages between workspaces).

## Critical Constraints

### Quality Gate (QUAL-04)
`assertDodAcClear(taskId, tx)` must be called by ALL three code paths that can set `status = 'DONE'`:
1. `tasks.service.updateStatus()`
2. `tasks.service.updateTask()` when body includes `status`
3. `tasks.service.reorderTasks()` when destination column is DONE

No inline logic. One shared utility. A bypass corrupts analytics and defeats the product differentiator.

### Sprint Race Condition (SPRT-02)
Partial unique index MUST be in the Phase 2 Sprint migration:
```sql
CREATE UNIQUE INDEX one_active_sprint_per_project ON "Sprint" ("projectId") WHERE status = 'ACTIVE';
```
Cannot be added retroactively safely.

### DoD Snapshot (QUAL-03)
`TaskDodCompletion` records are created inside the `startSprint` transaction (PLANNING → ACTIVE). NOT at task creation. Template changes after sprint start must not affect in-progress tasks.

### Cost Visibility (COST-06)
Cost data (rates + totals) stripped server-side from responses when caller has DEVELOPER `scrumRole`. Client-side hiding is insufficient — strip before serialization.

### Analytics Snapshot (ANLT-05)
`snapshotSprintMetrics(sprintId, tx)` is called INSIDE the `prisma.$transaction` that sets sprint to COMPLETED. Not after. Not in a background job.

### Refresh Token Rotation (INFR-04)
Delete consumed token and issue new one in `prisma.$transaction`. Update client to store the new token atomically.

## Phase Sequence (Hard Gates)

```
Phase 1: Foundation      → permissions.js + Company/Team structure
Phase 2: Sprint Core     → Scrum roles + sprint lifecycle + backlog
Phase 3: Quality Gates   → AC + DoD + DONE gate + AC review
Phase 4: Estimation/Cost → hourly rates + estimated/actual cost
Phase 5: Analytics       → velocity + commitment + quality dashboard
```

**Phase 1 is a hard gate.** No Phase 2+ work until `permissions.js` consolidation is verified complete (grep for `function getMember` returns zero results outside `lib/permissions.js`).

## Before Declaring Any Phase Complete

Run these checks:
- `grep -r "function getMember" server/src/modules/` — must return empty (Phase 1+)
- `grep -r "function requireMember" server/src/modules/` — must return empty (Phase 1+)
- All 3 DONE code paths call `assertDodAcClear` (Phase 3+)
- Sprint partial unique index exists in migration (Phase 2+)

## Subagent Model Rules

When spawning agents via the Agent tool, always apply this model split:

| Agent type | Model |
|------------|-------|
| `gsd-executor`, `gsd-code-fixer`, `gsd-code-reviewer`, `gsd-nyquist-auditor`, `gsd-security-auditor` | `sonnet` |
| `gsd-planner`, `gsd-phase-researcher`, `gsd-eval-planner`, `gsd-domain-researcher`, `gsd-roadmapper`, `gsd-ui-researcher`, `gsd-framework-selector`, `gsd-verifier`, `gsd-ui-auditor`, `gsd-eval-auditor`, `general-purpose`, `Plan`, `Explore` | `opus` |

## Workflow Commands

| Command | Purpose |
|---------|---------|
| `/gsd-plan-phase N` | Generate execution plan for phase N |
| `/gsd-discuss-phase N` | Review and refine phase N before planning |
| `/gsd-execute-plan` | Execute the current phase plan |
| `/gsd-verify-phase` | Verify phase goal achievement |

**Start here:** `/gsd-plan-phase 1`
