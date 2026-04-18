# Feature Landscape

**Domain:** Scrum-focused Project Management SaaS
**Researched:** 2026-04-17
**Confidence:** MEDIUM — Based on training knowledge (cutoff Aug 2025) covering Jira, Linear, Shortcut, Plane, and Scrum literature. Web research blocked during this session.

---

## Table Stakes

Features users expect in any Scrum PM product. Missing one = product feels incomplete or broken.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Sprint CRUD (create, start, complete) | Core Scrum rhythm; without this it's just a task list | Low | Status machine: PLANNING → ACTIVE → COMPLETED; only one ACTIVE per project |
| Backlog management with ordering | Every Scrum team needs an ordered product backlog | Medium | Drag-to-reorder; tasks live in backlog until pulled into sprint |
| Move tasks from backlog to sprint | Sprint planning is the primary backlog → sprint flow | Low | Bulk select + move; must update task.sprintId |
| Task story points | Story points are the lingua franca of sprint planning | Low | Numeric field on task; used for velocity calculation |
| Kanban board with swimlanes/columns | Visual sprint execution; teams check this daily | Medium | Existing; columns = task statuses |
| Drag-and-drop task reordering | Expected on any modern board; absence feels broken | Medium | Existing; extend to sprint backlog ordering |
| Sprint burndown chart | The classic sprint health view; widely expected | Medium | Remaining points over sprint days; requires daily snapshot or computed on-demand |
| Sprint velocity chart (team-level) | Appears in every Scrum retrospective | Medium | Points completed per sprint over time; bar chart |
| Task assignment to team member | Users cannot work without knowing who owns what | Low | Single assignee; existing field |
| Task status transitions | BACKLOG → TODO → IN_PROGRESS → IN_REVIEW → DONE | Low | Existing; extend with DoD gate at DONE transition |
| Task labels / tags | Filtering and categorization across the board | Low | Existing |
| Due dates and sprint dates | Sprint start/end dates gate what belongs in sprint | Low | Existing for tasks; add sprint-level dates |
| Search and filter tasks | Without this, large backlogs become unusable | Medium | Filter by: assignee, status, label, sprint, story points range |
| Role-based permissions | Without roles, anyone can delete anything | Medium | Scrum Master / Product Owner / Developer; blocks on sensitive ops |
| Multi-tenant isolation | Company data must never leak across tenants | High | Company-level row isolation; all queries scoped to company |
| User authentication (email/password + JWT) | Entry requirement for any SaaS | Low | Existing and working |
| Project CRUD with member management | Cannot run sprints without a project | Low | Existing; extend with Company → Projects → Teams hierarchy |

---

## Differentiators

Features that set SGestion apart from generic PM tools. Not universally expected, but highly valued when present — especially for Scrum teams who currently stitch these together manually.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Individual velocity per developer** | No major tool exposes per-developer velocity cleanly; Jira buries it or requires plugins | Medium | Story points completed (assigned to developer) / story points committed; per sprint and rolling average |
| **Commitment rate per developer** | Measures reliability: did this person deliver what they signed up for? | Medium | Tasks delivered / tasks committed to sprint; per sprint and trend line |
| **Quality pass rate per developer** | Measures first-time quality; Jira has no equivalent built-in | Medium | Tasks where AC passed on first review / total tasks reviewed; reveals rework cost |
| **Combined productivity dashboard (per sprint)** | Single view for SM/PO to assess individual contribution; currently requires spreadsheets | High | Spider/radar chart or side-by-side bars: velocity + commitment + quality for each developer |
| **Cumulative individual productivity over time** | Shows growth or decline trends per developer; coaching conversations become data-driven | Medium | Line chart per developer across sprint history; rolling 5-sprint window |
| **Acceptance Criteria as structured checklist** | Jira uses plain text description fields; no machine-enforceable AC | Medium | AC items as pass/fail checklist on task; reviewer must check each item before approving |
| **Definition of Done as project-level template** | Jira's DoD is a wiki page; not enforced at task level | Medium | DoD checklist template at project level; instance attached to each task at DONE transition |
| **Hard gate: task cannot be DONE without AC + DoD** | The enforcement is what competitors lack; Jira allows DONE bypass | Medium | Block status mutation to DONE if unchecked AC or DoD items remain; server-side enforced |
| **AC review workflow (PO approves)** | AC reviewed by PO before task can be closed; accountability chain | Medium | "Submit for AC review" action → PO sees pending reviews → approve/reject with note |
| **Scrum role enforcement (SM/PO/Dev)** | Most tools have generic roles; Scrum-specific roles reinforce accountability | Medium | SM manages sprints; PO owns backlog and approves AC; Dev works tasks |
| **Sprint goal tracking** | Sprint goal is a Scrum artifact; Linear and Shortcut ignore it | Low | Sprint has a goal string; displayed prominently during active sprint; referenced in retrospective |
| **Retrospective data (per sprint analytics summary)** | Post-sprint summary: team velocity, individual breakdown, AC rejection rate, rework rate | Medium | Auto-generated after sprint COMPLETED; exportable summary |

---

## Anti-Features

Things to deliberately NOT build. Either because competitors do them badly and they add cost without value, or because they are scope traps for a Scrum-first product.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| **Gantt / timeline views** | Gantt is antithetical to Scrum; teams that need it are doing waterfall; supporting it implies compatibility it doesn't have | Stick to board + backlog list; add roadmap view only post-MVP if demand emerges |
| **Generic checklist on tasks (non-DoD)** | Existing task checklists are unfocused; they blur the DoD concept | Migrate existing checklist feature into DoD instances; do not keep both patterns |
| **Inline commenting on tasks** | DB schema exists but comments are deferred; premature activation adds complexity without Scrum value in beta | Use AC rejection notes as the feedback loop instead; full comments post-beta |
| **Time tracking as a first-class productivity metric** | Hours logged ≠ productivity; overweighting it incentivizes logging theater; Jira makes this mistake | Keep time logging (existing) for estimation calibration only; never show it in productivity dashboard |
| **Notifications / email alerts** | High implementation cost; deferred per PROJECT.md; adds infra (email provider, templates, queues) | Wire real-time Socket.IO updates instead; push-based in-app alerts post-beta |
| **Integrations (Slack, GitHub, Jira import)** | Each integration is a mini-project; scope trap for beta | Explicitly deferred per PROJECT.md; focus on standalone value first |
| **Billing infrastructure** | Adds auth complexity, Stripe webhooks, plan gating, dunning; none of this validates product-market fit | Free beta; add billing after first 50 paying-intent users signal |
| **Custom workflow statuses** | Every team wants their own statuses; supporting this multiplies state machine complexity; Jira's flexibility is also its UX nightmare | Keep fixed Scrum statuses (BACKLOG → TODO → IN_PROGRESS → IN_REVIEW → DONE); the constraint enforces Scrum discipline |
| **Public / guest access** | Multi-tenant data isolation is already complex; adding public URLs for task sharing creates auth bypass surface area | Company-private only for beta; share via screenshot or export |
| **AI-generated story point estimation** | AI estimation gives confident wrong answers; teams stop thinking about complexity | Let developers estimate; provide historical average as reference only |
| **Mobile app** | Scrum ceremonies happen at desks; web-first serves 95% of use cases in beta | Responsive web is sufficient; native app post-MVP |

---

## How Leading Tools Handle DoD and AC

### Jira (Atlassian)
**DoD:** Wiki page in Confluence linked to project. Not enforced at the task level. Developers self-report completion. No machine-readable DoD.
**AC:** Free-text in "Description" field. Some teams use a checklist plugin (e.g., "Acceptance Criteria" custom field via app marketplace). No native AC approval workflow.
**Verdict:** DoD and AC are conventions, not enforced constraints. The gap is wide and painful.

### Linear
**DoD:** No native DoD concept. Completion = issue moved to "Done" state. No structured quality gate.
**AC:** "Sub-issues" can simulate AC items, but there is no reviewer approval flow. Status changes are unconstrained.
**Verdict:** Linear optimizes for speed and developer autonomy, not quality enforcement. No DoD/AC concept at all.

### Shortcut (formerly Clubhouse)
**DoD:** No native concept. Completion checklists exist as story tasks, but they are optional and not gated.
**AC:** Free-text in story description. No structured AC checklist or approval workflow.
**Verdict:** Same gap as Linear. Speed-first tool.

### Plane (open source)
**DoD:** No native DoD. Has issue cycles (sprints) but no quality gates.
**AC:** Free-text description field. Some checklist support via modules but not AC-specific.
**Verdict:** Most similar to Jira in structure, same gaps in quality enforcement.

### Insight: The enforced DoD + AC gap is real
None of the four major tools enforce DoD/AC at the status transition level. They all treat "done" as a user-declared state. SGestion's hard gate (server-side block on DONE unless all AC and DoD are checked) is a genuine differentiator, not a marginal one.

---

## How Leading Tools Handle Individual Productivity

### Jira
- Velocity chart: team-level only (story points completed per sprint). No per-developer breakdown in base product.
- Burndown chart: team-level remaining work over time.
- Cumulative flow diagram: team-level status distribution over time.
- Individual reports: available only via Jira Align (enterprise tier) or third-party plugins like "Velocity Charts for Jira" or "Time in Status."
- Commitment rate: no built-in concept.
- Quality pass rate: no built-in concept (would require linking to QA approval events).

### Linear
- "Insights" tab: issue completion rates, cycle time per team, throughput. No per-developer velocity.
- No story points by default (uses priority instead). Estimates are optional.
- No commitment rate or quality metrics.

### Shortcut
- Reports: throughput (stories completed per week), cycle time, lead time — all team-level.
- No per-developer productivity breakdown.

### Plane
- Basic analytics: issues opened/closed per time period. No sprint velocity, no per-developer metrics.

### Insight: Individual analytics are underbuilt across all tools
The category consensus is to report team-level metrics only. Per-developer metrics exist only in enterprise/plugin tiers (Jira Align, Targetprocess). SGestion targeting individual velocity + commitment + quality as first-class, built-in features for every tier is a genuine category gap to fill.

---

## What a Good Individual Productivity Dashboard Looks Like

Based on Scrum literature and product patterns from Linear Insights, Jira Align, and Agile analytics tools (Haystack, Swarmia, Pluralsight Flow):

### Per-Sprint View (Sprint Active or Completed)

**Cards row (KPIs):**
1. Velocity (this sprint): `X / Y points` (completed / committed) with trend arrow vs. last sprint
2. Commitment rate: `Z%` with color coding (green ≥ 80%, yellow 60-79%, red < 60%)
3. Quality pass rate: `Q%` first-pass AC approval rate with trend vs. last sprint
4. Tasks in review / tasks blocked: surface actionable work items

**Bar chart: Points Committed vs. Points Completed** (per developer, grouped bars, current sprint)

**Trend line chart: Rolling velocity** (last 5 sprints) — shows growth or decline pattern

**Radar / spider chart: Three-metric composite** (velocity, commitment, quality) — for retrospective conversations; shows balance vs. imbalance

**Table: Task list** with AC review status — lets developer and SM see exactly which tasks are pending, passed, or rejected

### Per-Developer Profile View (Cumulative)

- Rolling 5-sprint averages for all three metrics
- Sprint-by-sprint history table
- AC rejection reasons (aggregated) — "what kinds of tasks fail AC most?" — coaching signal

### Design Principles

1. No raw hours in the productivity dashboard — hours logging exists for estimation, not performance management
2. Metrics are always relative to commitment, not absolute — avoids penalizing developers on harder tasks
3. Quality pass rate requires at least 5 reviewed tasks to be displayed — small sample sizes cause noise
4. Trend direction matters more than point-in-time value — show arrows and 3-sprint rolling average
5. Dashboard visible to: developer themselves + Scrum Master + Product Owner; never surfaced to external stakeholders without explicit export

---

## Feature Dependencies

```
Company entity
  └─ Projects (scoped to Company)
       └─ Teams (groups of users in Company, assigned to Project)
            └─ Scrum Roles (SM / PO / Dev per Team+Project)
                 └─ Sprints (belong to Project)
                      └─ Backlog (tasks not in sprint)
                           └─ Task story points (required for velocity)
                                └─ AC checklist (per task)
                                └─ DoD instance (per task, from project template)
                                     └─ DONE gate (blocks if AC or DoD incomplete)
                                          └─ AC approval workflow (PO reviews)
                                               └─ Quality pass rate metric
                                     └─ Velocity calculation (points completed / committed)
                                     └─ Commitment rate calculation (tasks delivered / tasks committed)
                                          └─ Individual productivity dashboard
                                               └─ Sprint retrospective summary
```

**Critical path for analytics:** Story points → Sprint structure → DoD/AC gates → Productivity metrics. Analytics cannot exist before the data pipeline is wired.

**DoD gate dependency:** DoD project template must exist before any task can use it. Template management UI must ship before task-level DoD instances.

**AC approval dependency:** AC checklist on task must ship before the AC review workflow (PO approve/reject). The workflow adds a state machine on top of the checklist structure.

---

## MVP Recommendation

### Must ship for beta to be usable as Scrum PM:

1. Sprint CRUD + PLANNING/ACTIVE/COMPLETED status machine
2. Backlog with ordering; move tasks to sprint
3. Task story points field
4. Scrum roles (SM / PO / Dev) replacing OWNER/ADMIN/MEMBER/VIEWER
5. Company → Projects → Teams hierarchy
6. Acceptance Criteria checklist per task (structured, not free text)
7. Definition of Done project template + per-task instance
8. Hard DONE gate (server-side: all AC + DoD must be checked)
9. AC review workflow: Developer submits → PO approves/rejects
10. Individual velocity + commitment rate + quality pass rate metrics
11. Per-sprint individual productivity dashboard (KPI cards + bar chart)

### Defer without losing core value:

| Feature | Reason to defer |
|---------|----------------|
| Burndown chart | Useful but not required for MVP; teams can infer from board state |
| Cumulative velocity trend (5-sprint rolling) | Requires at least 5 completed sprints; defer until data exists |
| Sprint retrospective auto-summary | Nice-to-have; teams can read the dashboard manually at first |
| Radar/spider chart composite view | Complex visualization; bar chart is sufficient at MVP |
| Real-time Socket.IO emits | Infrastructure exists; activate incrementally per feature, not a hard MVP blocker |
| Search and filter (advanced) | Basic status filter is enough at MVP; full-text search is a polish item |

### Never build (anti-features confirmed):

Gantt, custom statuses, AI estimation, billing, mobile app, public access, Slack/GitHub integrations.

---

## Sources

**Confidence note:** WebSearch and WebFetch were blocked during this research session. All findings draw from training knowledge (cutoff August 2025) covering:
- Jira Software documentation and Scrum guide (Atlassian)
- Linear product documentation and feature changelog
- Shortcut (formerly Clubhouse) product documentation
- Plane open-source GitHub repository and documentation
- Scrum Guide 2020 (Schwaber & Sutherland)
- Agile analytics tools: Swarmia, Haystack, Pluralsight Flow, LinearB — patterns for individual developer metrics
- Atlassian Agile Coach articles on velocity, burndown, sprint planning

**Confidence levels by section:**
| Section | Confidence | Reason |
|---------|------------|--------|
| Table stakes | HIGH | These are industry-standard across all tools; well-documented in training data |
| Jira feature comparison | HIGH | Jira is heavily documented; training data is deep |
| Linear feature comparison | MEDIUM | Linear changes rapidly; some details may be post-cutoff |
| Shortcut / Plane feature comparison | MEDIUM | Less frequently updated; core features stable |
| DoD/AC gap assessment | HIGH | None of these tools have enforced AC/DoD as of training cutoff; gap is consistently confirmed |
| Individual analytics gap | HIGH | Jira Align exists but is enterprise-only; per-developer metrics absent from base tier across all tools |
| Dashboard design principles | MEDIUM | Based on agile analytics tool patterns + Scrum literature; not a specific tool's implementation |
| Anti-features | HIGH | Well-established scope traps in PM SaaS category |
