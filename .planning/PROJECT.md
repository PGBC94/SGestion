# SGestion — Scrum-Focused Project Management Platform

## What This Is

SGestion is a multi-tenant SaaS project management platform built around the Scrum framework. Teams inside companies manage projects through full sprint cycles — backlog → sprint planning → execution → done — with quality gates enforced via Acceptance Criteria and Definition of Done. The platform differentiates on individual productivity analytics: every team member's velocity, commitment rate, and quality pass rate are visible and tracked per sprint.

## Core Value

A team can run a complete Scrum sprint — create it, plan tasks with acceptance criteria and definition of done, execute, and get an individual productivity breakdown — all in one place.

## Requirements

### Validated

*(Inferred from existing codebase — these capabilities are built and working)*

- ✓ User registration and login with email/password — existing
- ✓ JWT dual-token auth (access + refresh) with auto-renewal — existing
- ✓ Project CRUD with member invitation and per-project roles (OWNER/ADMIN/MEMBER/VIEWER) — existing
- ✓ Task CRUD with statuses: BACKLOG, TODO, IN_PROGRESS, IN_REVIEW, DONE — existing
- ✓ Kanban board with drag-and-drop column/reorder — existing
- ✓ Task checklists (generic) — existing
- ✓ Bug tracking per project — existing
- ✓ Labels per project — existing
- ✓ Time logging with start/stop timer per task — existing
- ✓ Real-time Socket.IO infrastructure (rooms wired, emits pending) — existing
- ✓ Global user roles: ADMIN, MANAGER, DEVELOPER, QA — existing

### Active

*(Building toward these — hypotheses until shipped)*

**Multi-tenancy & Hierarchy:**
- [ ] Company/Organization entity as the top-level tenant boundary
- [ ] Company → Projects → Teams hierarchy replacing flat project membership
- [ ] Team model: group of users within a company, assigned to projects

**Scrum Structure:**
- [ ] Sprint CRUD: name, goal, start date, end date, status (PLANNING/ACTIVE/COMPLETED)
- [ ] Backlog management: ordered product backlog, drag to prioritize, move to sprint
- [ ] Task story points field for sprint planning
- [ ] Tasks belong to a sprint (or remain in backlog)

**Quality Gates:**
- [ ] Acceptance Criteria per task: structured list of pass/fail criteria attached to each story
- [ ] Definition of Done: per-project DoD checklist template applied at task completion
- [ ] Task cannot be marked DONE unless all DoD items are checked and AC are confirmed

**Scrum Roles:**
- [ ] Scrum Master role: manages sprints, unblocks team, sees all metrics
- [ ] Product Owner role: owns backlog, sets priorities, approves AC
- [ ] Developer role: works tasks, updates time/progress
- [ ] Role-based permissions replacing current OWNER/ADMIN/MEMBER/VIEWER model

**Productivity Analytics:**
- [ ] Per-sprint velocity per developer: story points completed vs. committed
- [ ] Commitment rate per developer: tasks delivered / tasks committed to sprint
- [ ] Quality pass rate per developer: tasks that passed AC on first review / total tasks
- [ ] Combined productivity dashboard per sprint and cumulative over time

**Real-time:**
- [ ] Wire Socket.IO emits for task mutations, sprint updates, and AC/DoD changes

### Out of Scope

- Billing / paid subscriptions — free beta launch; add later
- OAuth / social login — custom auth sufficient for beta
- Comments, in-app notifications, project chat — DB schema exists; deferred to post-beta
- Avatar upload / user profile management — deferred
- Mobile app — web-first for now
- Integrations (Slack, GitHub, Jira import) — future milestone

## Context

**Existing codebase:** Full-stack monorepo (Node.js + Express + Prisma/PostgreSQL on server; React 19 + Vite + Tailwind + Zustand on client). REST API + Socket.IO. Deployed on Railway. No tests exist.

**Architecture pattern:** Module-per-feature on server (`routes → controller → service`), Domain store per feature on client (Zustand). Strict separation — no shared code between workspaces.

**Key tech debt to navigate:**
- `getMember`/`requireMember` helpers copy-pasted across all 6 service files — need consolidation before adding new service modules
- VIEWER role is defined but never enforced — must fix when adding Scrum roles
- Refresh token not rotated on use — security gap to address
- Zero tests — any new feature must not make the test gap worse

**Scrum role mapping note:** Existing schema has global `Role` enum (ADMIN/MANAGER/DEVELOPER/QA) and per-project `ProjectRole` enum (OWNER/ADMIN/MEMBER/VIEWER). New Scrum roles (Scrum Master/PO/Developer) will replace or extend the per-project role model — needs deliberate schema migration strategy.

## Constraints

- **Tech stack**: Node.js + Express + Prisma + PostgreSQL (server), React + Vite + Tailwind + Zustand (client) — no major framework changes
- **Deployment**: Railway — both client (static) and server (Node) services; migrations run on deploy
- **No breaking changes**: Auth and existing task/project flows must keep working during Scrum feature additions
- **Beta scope**: No billing infrastructure; single pricing tier (free)
- **JavaScript only**: No TypeScript migration in scope

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Scrum-first, not generic PM | ClickUp's generic model misses key productivity/quality metrics; Scrum provides natural structure for tracking | — Pending |
| Multi-tenant: Company → Projects → Teams | SaaS requires org-level isolation; teams allow cross-project collaboration within a company | — Pending |
| Full Scrum roles with permissions (SM/PO/Dev) | Role-based access enforces Scrum accountability; not just labels | — Pending |
| Free beta, billing deferred | Validate product-market fit before adding payment complexity | — Pending |
| Acceptance Criteria + DoD as quality gates | "High quality" is measurable: tasks must pass explicit criteria before DONE | — Pending |
| Productivity = velocity + commitment + quality combined | Individual metric alone is gaming-prone; combined view gives honest picture | — Pending |
| Socket.IO emits wired in Phase 2+ | Infrastructure exists; activate as features are built rather than big-bang | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-04-17 after initialization*
