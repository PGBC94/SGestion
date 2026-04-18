# Technology Stack — Scrum Features Addition

**Project:** SGestion
**Researched:** 2026-04-17
**Mode:** Additive — extending existing Node.js + Express + Prisma + PostgreSQL + React + Vite + Tailwind + Zustand stack
**Confidence:** MEDIUM-HIGH (based on training knowledge through Aug 2025; external tool access unavailable for live verification)

---

## Existing Stack (Do Not Change)

These are pinned — no migration in scope per PROJECT.md constraints.

| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js | 22.15.1 |
| Server framework | Express | 4.21.2 |
| ORM | Prisma + @prisma/client | 6.0.0 |
| Database | PostgreSQL | (Railway-managed) |
| Frontend framework | React | 19.2.4 |
| Build tool | Vite | 8.0.4 |
| Styling | Tailwind CSS | 3.4.17 |
| State management | Zustand | 5.0.12 |
| Drag-and-drop | @dnd-kit/core + @dnd-kit/sortable | 6.3.1 / 10.0.0 |
| Real-time | Socket.IO (server + client) | 4.8.1 / 4.8.3 |
| HTTP client | axios | 1.7.9 |
| Validation | zod | 3.24.1 |
| Language | JavaScript (ESM) — no TypeScript | — |

---

## Recommended Additions

### Charting / Analytics Visualization (Client)

**Recommended: Recharts ^2.12.x**

```bash
npm install recharts --workspace=client
```

Why Recharts over alternatives:
- Built on D3 but exposes a React-component API — no imperative D3 code. Composable `<LineChart>`, `<BarChart>`, `<AreaChart>`, `<RadarChart>` components work cleanly in JSX.
- Tailwind-compatible: all sizing done via `width`/`height` props or `ResponsiveContainer`; no CSS-in-JS conflicts.
- Covers every chart type needed for Scrum analytics: line chart for velocity trends, bar chart for per-developer story-point comparisons, area chart for burndown (cumulative remaining points), radar/spider chart for team health overview.
- Smaller footprint than Chart.js + react-chartjs-2 wrapper combination. Chart.js bundles the entire canvas renderer regardless of which charts are used; Recharts is tree-shakable at the component level.
- Better maintained than Victory or Nivo for plain React without a design-system dependency.
- No peer-dep conflicts with React 19.

**Confidence:** MEDIUM — Recharts 2.x is the dominant React chart library as of 2025; version pinning should be verified against current npm registry before install.

What NOT to use:
- **Chart.js + react-chartjs-2:** Requires canvas registration boilerplate; not tree-shakable; wrapper adds an abstraction layer that breaks fast.
- **Nivo:** Excellent charts but pulls in `@nivo/core` + multiple sub-packages; heavy bundle; requires `@emotion/react` which can conflict with Tailwind's style approach.
- **Victory:** Maintained by Formidable but sparse updates in 2024-2025; smaller community than Recharts.
- **D3 directly:** No JSX API; imperative lifecycle management fights React's rendering model; inappropriate for this team's skill baseline.

Key charts to build:
- `<AreaChart>` — Sprint burndown (remaining story points per day)
- `<BarChart>` — Per-developer velocity (committed vs. completed story points per sprint)
- `<LineChart>` — Velocity trend over multiple sprints
- `<RadialBarChart>` or percentage display — Commitment rate and quality pass rate per developer

---

### Date Handling (Server + Client)

**Recommended: date-fns ^3.6.x**

```bash
# Server
npm install date-fns --workspace=server

# Client
npm install date-fns --workspace=client
```

Why date-fns:
- Sprint features require date math: sprint duration calculation, burndown day-by-day data point generation, "days remaining in sprint" display, overdue detection, velocity rollup by sprint window.
- date-fns is fully tree-shakable (import only the functions you use), so bundle impact is proportional to actual usage.
- Works in plain ESM with no global state — safe for server-side use in Express service functions.
- Functions like `eachDayOfInterval`, `differenceInDays`, `isWithinInterval`, `startOfDay`, `endOfDay`, `parseISO`, `format` cover 100% of sprint date logic needed.
- No Moment.js: Moment is in maintenance mode, mutable, and ships a large locale bundle regardless of usage.
- No Luxon: Adds complexity without benefit over date-fns for this use case.
- No dayjs: Slightly smaller but more limited API; date-fns is the more mature choice for server-side analytics queries.

**Confidence:** HIGH — date-fns 3.x is the unambiguous current standard for functional date utilities in Node/React ecosystems as of 2025.

---

### Multi-Tenancy: Company / Organization Layer (Server — Prisma Schema)

**Recommended: Prisma row-level scoping (application-level tenancy, no external library)**

No additional library is needed. The correct pattern for this stack and scale is:

**Approach: Application-level tenant isolation via `companyId` foreign key threading**

Every query in every service function already scopes by `projectId`. The same pattern extends to `companyId`:
1. Add `Company` model to schema with `id`, `name`, `slug`, `createdAt`.
2. Add `CompanyMember` join table: `userId`, `companyId`, `role` (OWNER / ADMIN / MEMBER).
3. Add `companyId` FK to `Project` — every project belongs to one company.
4. `authenticate` middleware already provides `req.user.sub`. Add a `getCompanyMember(companyId, userId)` helper (mirroring existing `getMember`) in the new `server/src/lib/permissions.js` consolidation.
5. All service functions receive `companyId` from the route/controller and validate membership before touching any data.

Why NOT PostgreSQL schemas (schema-per-tenant):
- Prisma does not support dynamic schema switching without raw SQL or connection pool gymnastics.
- Railway's managed PostgreSQL makes per-schema migration management fragile.
- At beta scale (single pricing tier, free), the operational complexity is unjustifiable.
- Application-level scoping with proper indexes on `companyId` performs identically at beta scale.

Why NOT Row-Level Security (RLS) at the PostgreSQL level:
- Requires setting `SET app.current_tenant_id` on each connection, which Prisma's connection pool does not support cleanly.
- Adds a hidden enforcement layer that is invisible to developers reading service code — authorization logic becomes split between application and database.
- Appropriate at scale (10K+ tenants) but premature complexity for this project.

**Confidence:** HIGH — application-level `companyId` threading is the documented Prisma multi-tenancy recommendation and the correct pattern for this stack.

Reference: https://www.prisma.io/docs/guides/other/multi-tenancy

---

### Sprint Analytics: Computed at Query Time (Server — No External Library)

**Recommended: Pure Prisma aggregation queries — no analytics library**

Sprint productivity metrics (velocity, commitment rate, quality pass rate) are computed from existing relational data. No analytics library is needed or appropriate.

Velocity per developer per sprint:
```js
// Committed: tasks assigned to userId in sprint at planning time (story points)
// Completed: tasks where status === 'DONE' and assigneeId === userId in sprint
const committed = await prisma.task.aggregate({
  where: { sprintId, assigneeId: userId },
  _sum: { storyPoints: true }
})
const completed = await prisma.task.aggregate({
  where: { sprintId, assigneeId: userId, status: 'DONE' },
  _sum: { storyPoints: true }
})
```

Commitment rate (tasks completed / tasks committed):
```js
const [total, done] = await Promise.all([
  prisma.task.count({ where: { sprintId, assigneeId: userId } }),
  prisma.task.count({ where: { sprintId, assigneeId: userId, status: 'DONE' } })
])
```

Quality pass rate (tasks that passed AC on first review):
- Requires `firstReviewPassed: Boolean` field on Task (or tracking AC confirmation without rejection).
- Computed as: `count(tasks where firstReviewPassed = true) / count(tasks DONE)`.

Burndown data generation:
- Use `date-fns eachDayOfInterval` to generate day array for sprint date range.
- For each day, count story points remaining (`status !== 'DONE'` tasks as of that date — requires either snapshotting status per day or using `Task.updatedAt` as a proxy for completion date).
- Recommended: Add `completedAt DateTime?` field to Task, set when status transitions to DONE. This enables precise burndown queries.

Why no analytics library (cube.js, metabase embed, etc.):
- Cube.js is a pre-aggregation layer designed for data warehouses — massive overkill for 3 metrics on a PostgreSQL table with < 10K rows at beta.
- All required aggregations are simple `COUNT` and `SUM` queries that Prisma handles natively.
- External BI tools would require separate infrastructure and break the single Railway deployment model.

**Confidence:** HIGH — the analytics required are standard SQL aggregations fully expressible in Prisma.

---

### Permissions / Role Guard Consolidation (Server)

**Recommended: No external library — consolidate into `server/src/lib/permissions.js`**

The existing codebase duplicates `getMember`/`requireMember` across 6 service files (documented in CONCERNS.md as tech debt). The Scrum role expansion makes this debt critical: adding Scrum roles (SCRUM_MASTER / PRODUCT_OWNER / DEVELOPER) to the permission model across 6+ service files without consolidation guarantees a permissions bug.

The fix before adding Scrum modules:
```js
// server/src/lib/permissions.js
export async function getCompanyMember(companyId, userId) { ... }
export async function getProjectMember(projectId, userId) { ... }
export function requireRole(member, allowedRoles) {
  if (!allowedRoles.includes(member.role)) throw { status: 403, message: 'Forbidden' }
}
export function requireProjectOwnerOrAdmin(member) {
  requireRole(member, ['OWNER', 'ADMIN', 'SCRUM_MASTER'])
}
```

Why not CASL or similar:
- CASL is well-maintained but introduces a DSL (`can`, `cannot`, `defineAbilitiesFor`) that conflicts with this codebase's plain-object guard pattern.
- At this scale and with JavaScript-only constraint, a hand-rolled permissions module is more readable, easier to test, and requires zero dependencies.
- CASL would be appropriate if the permission model had 15+ resource types with complex conditional rules. This project has 2-3 resource types (company, project, task) with 4-5 roles.

**Confidence:** HIGH — this is a structural refactor, not a library decision.

---

### Backlog Ordering / Sprint Planning Drag-and-Drop (Client)

**Recommended: @dnd-kit (already installed) — extend existing usage**

The project already uses `@dnd-kit/core ^6.3.1` and `@dnd-kit/sortable ^10.0.0` for the Kanban board. No additional drag-and-drop library is needed.

Backlog ordering and "move to sprint" drag interactions can be built with the same `useSortable` and `DndContext` hooks already in use. The existing `reorderTasks` service endpoint pattern (Prisma `$transaction` with `order` field updates) directly supports ordered backlog.

Backlog-specific additions:
- Use `@dnd-kit/sortable`'s `SortableContext` with `verticalListSortingStrategy` for backlog list (vs. kanban's grid strategy).
- Add `backlogOrder: Int` field to `Task` model (separate from `order` used within sprint columns).

**Confidence:** HIGH — confirmed by existing codebase usage; no version conflict.

---

### Real-Time Sprint Updates (Server + Client)

**Recommended: Socket.IO (already installed) — wire existing infrastructure**

Socket.IO 4.8.x is already installed and the room infrastructure is wired (rooms, auth middleware). No new library is needed.

Sprint-specific rooms to add:
- `sprint:<sprintId>` — broadcast sprint status changes, task movement into/out of sprint
- Continue using `project:<projectId>` for task mutations (already defined)

Events to emit from service functions after DB writes:
```js
getIO().to(`project:${projectId}`).emit('sprint:updated', sprint)
getIO().to(`project:${projectId}`).emit('task:moved-to-sprint', { taskId, sprintId })
getIO().to(`project:${projectId}`).emit('ac:confirmed', { taskId })
```

**Confidence:** HIGH — architecture is already in place; this is implementation work, not a library decision.

---

### Input Validation (Server)

**Recommended: Zod (already installed) — extend existing schemas**

Zod 3.24.1 is already installed and used for request validation. All new Scrum endpoints (sprint CRUD, AC management, DoD templates, story point updates) follow the same `validate(schema, req.body)` pattern already established.

New enum values to add to Zod schemas (mirroring Prisma):
```js
const SprintStatus = z.enum(['PLANNING', 'ACTIVE', 'COMPLETED'])
const ScrumRole = z.enum(['SCRUM_MASTER', 'PRODUCT_OWNER', 'DEVELOPER'])
```

**Confidence:** HIGH — no change in tooling.

---

### Database Indexes (Prisma Schema — Critical for Analytics)

**Recommended: Add explicit `@@index` directives before Scrum queries run**

The existing schema has no `@@index` directives (documented in CONCERNS.md as a performance gap). Sprint analytics queries filter on `sprintId`, `assigneeId`, and `status` simultaneously. Without indexes these become full table scans.

Add to schema:
```prisma
model Task {
  // ... existing fields ...
  @@index([projectId])
  @@index([projectId, status])
  @@index([sprintId])
  @@index([sprintId, assigneeId])
  @@index([sprintId, assigneeId, status])
  @@index([assigneeId])
}

model ProjectMember {
  // ...
  @@index([userId])
  @@index([projectId])
}

model Sprint {
  // new model
  @@index([projectId])
  @@index([projectId, status])
}
```

**Confidence:** HIGH — standard Prisma index pattern; PostgreSQL B-tree indexes on FK + status columns are the correct approach for this query pattern.

---

## Summary: Net New Dependencies

### Client (add to `client/package.json`)

| Package | Version | Purpose |
|---------|---------|---------|
| `recharts` | `^2.12.0` | Sprint burndown, velocity charts, per-developer analytics |
| `date-fns` | `^3.6.0` | Sprint date display, "days remaining", date formatting |

```bash
npm install recharts date-fns --workspace=client
```

### Server (add to `server/package.json`)

| Package | Version | Purpose |
|---------|---------|---------|
| `date-fns` | `^3.6.0` | Burndown data point generation in analytics service |

```bash
npm install date-fns --workspace=server
```

### Zero new libraries for:
- Multi-tenancy — Prisma schema extension + application-level scoping
- Sprint analytics computation — Prisma aggregation queries
- Drag-and-drop (backlog, sprint planning) — @dnd-kit already installed
- Real-time — Socket.IO already installed
- Permissions — consolidate into `permissions.js` lib file
- Validation — Zod already installed

---

## Alternatives Considered

| Category | Recommended | Alternative Considered | Why Rejected |
|----------|-------------|----------------------|--------------|
| Charting | Recharts 2.x | Chart.js + react-chartjs-2 | Non-tree-shakable canvas bundle; boilerplate registration |
| Charting | Recharts 2.x | Nivo | Pulls @emotion/react; heavier bundle; design-system assumptions |
| Charting | Recharts 2.x | Victory | Sparser updates in 2024-2025; smaller community |
| Date utils | date-fns 3.x | Moment.js | Maintenance mode; mutable; large locale bundle |
| Date utils | date-fns 3.x | Luxon | More complex API than needed; no benefit over date-fns here |
| Multi-tenancy | App-level companyId | Schema-per-tenant (Postgres schemas) | Prisma doesn't support dynamic schema switching cleanly |
| Multi-tenancy | App-level companyId | Row-Level Security (RLS) | Prisma connection pool incompatibility; hidden enforcement layer |
| Analytics compute | Prisma queries | Cube.js | Data warehouse overkill; separate infrastructure |
| Permissions | Custom permissions.js | CASL | DSL conflicts with existing guard pattern; over-engineered for 3 resource types |
| Drag-and-drop | @dnd-kit (existing) | react-beautiful-dnd | Deprecated by Atlassian; unmaintained since 2023 |

---

## Version Verification Note

Version numbers for `recharts` (^2.12.x) and `date-fns` (^3.6.x) are based on training data through August 2025. Before installing, verify current latest versions:
- recharts: https://www.npmjs.com/package/recharts
- date-fns: https://www.npmjs.com/package/date-fns

All other libraries are already pinned in the existing codebase.

---

## Sources

- Existing codebase: `server/package.json`, `client/package.json`, `server/prisma/schema.prisma`
- Project constraints: `.planning/PROJECT.md`
- Codebase concerns (tech debt): `.planning/codebase/CONCERNS.md`
- Prisma multi-tenancy docs: https://www.prisma.io/docs/guides/other/multi-tenancy (HIGH confidence — official source)
- Recharts project: https://recharts.org (MEDIUM confidence — library status as of Aug 2025 training data)
- date-fns project: https://date-fns.org (HIGH confidence — stable v3 API)
- @dnd-kit documentation: https://docs.dndkit.com (HIGH confidence — confirmed by existing codebase usage)

---

*Research: 2026-04-17 | Confidence: MEDIUM-HIGH | External tool access: unavailable (training data Aug 2025)*
