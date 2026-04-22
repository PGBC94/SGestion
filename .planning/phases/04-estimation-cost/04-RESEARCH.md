# Phase 4: Estimation & Cost — Research

**Researched:** 2026-04-20
**Domain:** Hourly rate management, estimated vs. actual cost aggregation, server-side role-gated data serialization
**Confidence:** HIGH

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| COST-01 | Each task has an estimated hours field set during sprint planning | `Task.estimatedHours Float?` already in schema; field needs UI wiring only |
| COST-02 | Actual hours tracked via existing time logging per task | `TimeLog.durationMinutes` already populated; cost module reads from it — no new infrastructure |
| COST-03 | Company admin can set an hourly rate (with currency) per team member | `CompanyMember` migration needed: add `hourlyRate Decimal?` + `currency String?`; PATCH endpoint on companies module |
| COST-04 | Project shows estimated cost: sum(estimatedHours × hourlyRate) per developer | Server-side Prisma aggregate + join; returned conditionally per scrumRole |
| COST-05 | Project shows actual cost: sum(durationMinutes / 60 × hourlyRate) per developer | Same cost module, different aggregation path; TimeLog `_sum.durationMinutes` grouped by userId |
| COST-06 | Cost data visible only to SM/PO; Developers see hours only | Server-side strip of `hourlyRate`, `estimatedCost`, `actualCost` before serialization |
</phase_requirements>

---

## Summary

Phase 4 adds hourly rate tracking to `CompanyMember`, estimated hours to `Task` (already in schema — verified), and a new `cost/` server module that aggregates data into a per-developer breakdown. The single critical correctness requirement is COST-06: cost fields must be stripped server-side before the response is serialized when the caller has DEVELOPER `scrumRole`. Client-side conditional rendering is not sufficient because the raw API response body would still contain the data.

The schema work is minimal — `Task.estimatedHours Float?` already exists in the current Prisma schema (added in an earlier migration). Only `CompanyMember` needs two new columns: `hourlyRate Decimal?` and `currency String? @default("USD")`. The cost aggregation pattern follows the same Prisma aggregate approach already used in `time-logs.service.js` (`getTotalTime` uses `prisma.timeLog.aggregate` with `_sum.durationMinutes`). The cost module extends that pattern: group by `userId`, sum `durationMinutes`, join `CompanyMember.hourlyRate`, compute totals in JavaScript after the DB query (because Prisma cannot multiply across tables in a single aggregate call).

The client gets a new `CostPage.jsx` route and a corresponding sidebar nav link. The page renders conditionally based on what the server returns — if cost columns are absent from the response (DEVELOPER role), cost columns are not rendered. The UI component drives from server data, not from a hardcoded role check on the client.

**Primary recommendation:** Build the cost module as a single `getCostBreakdown(projectId, sprintId, userId)` service function that: (1) aggregates actual hours from `TimeLog` grouped by `userId`, (2) aggregates estimated hours from `Task` grouped by `assigneeId`, (3) fetches `CompanyMember.hourlyRate` for each developer, (4) computes cost totals in application code, (5) strips cost fields when caller's `scrumRole === 'DEVELOPER'` before returning.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Hourly rate storage | Database (CompanyMember) | API / Backend | Rate belongs to the company-member relationship, not per-project |
| Rate management endpoint | API / Backend | — | PATCH /api/companies/:id/members/:userId/rate — company-scoped, SM or company ADMIN only |
| Cost aggregation computation | API / Backend | — | Server-side: Prisma aggregate + application-layer multiply; never raw arrays to client |
| Role-gated field stripping | API / Backend | — | MUST happen server-side before serialization; client cannot be trusted for COST-06 |
| Estimated hours field | Database (Task) | API / Backend | Already in schema; needs UI wiring and controller Zod update |
| Cost breakdown display | Browser / Client | — | CostPage.jsx renders what the server returns; no client-side role check for data presence |
| Sprint filter for cost view | API / Backend | Browser / Client | Query param `?sprintId=` filters which tasks/logs are included in breakdown |

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma Client | ^6.0.0 (already installed) | Aggregate queries for hours and rate joins | Already in codebase; `aggregate` + `groupBy` handle cost sums |
| Express | ^4.21.2 (already installed) | Route handler for new cost and rate endpoints | Already in codebase |
| Zod | ^3.24.1 (already installed) | Input validation in controllers | Already used in all controllers |
| React 19 | ^19.2.4 (already installed) | CostPage.jsx component | Already in codebase |
| Tailwind CSS | ^3.4.17 (already installed) | Table and card styling for cost view | Already in codebase |
| Zustand | ^5.0.12 (already installed) | useCostStore.js for cost data | Already in codebase |
| Axios | ^1.7.9 (already installed) | cost.api.js API calls | Already in codebase |

**No new dependencies required for Phase 4.** [VERIFIED: client/package.json, server/package.json]

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Prisma `$queryRaw` | built-in | Cross-table multiply if groupBy limitation blocks | Only if Prisma groupBy cannot express estimatedHours × hourlyRate join |

**Note on Prisma aggregate limitation:** Prisma's `groupBy` does not support `SUM(field1 × field2)` across joined tables in a single query. [VERIFIED: prisma.io docs] The correct pattern for this phase is: (1) fetch aggregated hours from DB, (2) fetch rates from DB, (3) multiply in JavaScript at the service layer. This is NOT the `TimePage.jsx` anti-pattern because: (a) the result set is bounded (one row per developer, not all time logs), and (b) the output is pre-computed totals, not raw arrays passed to the client.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Application-layer multiply after two queries | `$queryRaw` with SQL JOIN × multiply | Raw SQL works but loses type safety and breaks Prisma's migration model; use only if query count becomes a problem |
| Separate `currency` on CompanyMember | Global project currency setting | Per-member currency allows multi-currency teams; simpler for beta to keep per-member |

**Installation:** No new installs required.

---

## Architecture Patterns

### System Architecture Diagram

```
Client (CostPage.jsx)
        |
        | GET /api/projects/:projectId/cost?sprintId=X
        v
cost.routes.js → cost.controller.js
        |
        v
cost.service.getCostBreakdown(projectId, sprintId, userId)
        |
        |── getProjectMember(projectId, userId)         ← permissions.js
        |── requireProjectMember(member)                ← permissions.js
        |── requireSameCompany(project, userId)         ← permissions.js
        |
        |── prisma.timeLog.groupBy(                     ← actual hours per developer
        |     by: ['userId'],
        |     where: { task: { projectId, sprintId } },
        |     _sum: { durationMinutes: true }
        |   )
        |
        |── prisma.task.groupBy(                        ← estimated hours per developer
        |     by: ['assigneeId'],
        |     where: { projectId, sprintId },
        |     _sum: { estimatedHours: true }
        |   )
        |
        |── prisma.companyMember.findMany(              ← hourlyRate per developer
        |     where: { companyId, userId: { in: developerIds } }
        |   )
        |
        |── application-layer: build per-developer array
        |   { developerId, name, estimatedHours, actualHours,
        |     estimatedCost?, actualCost?, hourlyRate? }
        |
        |── if (member.scrumRole === 'DEVELOPER'):
        |     strip hourlyRate, estimatedCost, actualCost
        |
        v
  JSON response to client

Separate flow: rate management
Client → PATCH /api/companies/:companyId/members/:userId/rate
        → companies.controller.updateMemberRate
        → companies.service.updateMemberRate
        → getCompanyMember + requireCompanyAdmin OR requireScrumMasterOrAbove
        → prisma.companyMember.update({ hourlyRate, currency })
```

### Recommended Project Structure
```
server/src/modules/cost/
├── cost.routes.js       # GET /projects/:projectId/cost
├── cost.controller.js   # validate query params, call service
└── cost.service.js      # getCostBreakdown — aggregation + role strip

client/src/
├── pages/CostPage.jsx           # estimated vs actual table per developer
├── api/cost.api.js              # getCostBreakdown(projectId, sprintId?)
└── stores/useCostStore.js       # { breakdown, loading, fetch }
```

**Rate management endpoint** lives in the existing `companies/` module:
- New function: `companies.service.updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency })`
- New controller handler: `companies.controller.updateMemberRate`
- New route: `PATCH /api/companies/:companyId/members/:userId/rate` (added to `companies.routes.js`)

### Pattern 1: Server-Side Role Strip (COST-06)
**What:** After computing cost breakdown, delete cost-revealing fields from each developer object when caller is DEVELOPER.
**When to use:** Every response from `getCostBreakdown` — no exceptions.
**Example:**
```javascript
// Source: codebase pattern (permissions.js scrumRole check) + CLAUDE.md constraint
function stripCostFields(breakdown) {
  return breakdown.map(({ hourlyRate, estimatedCost, actualCost, ...rest }) => rest)
}

export async function getCostBreakdown(projectId, sprintId, userId) {
  // ... aggregation queries ...

  const result = developers.map((dev) => ({
    developerId: dev.userId,
    name: dev.user.name,
    estimatedHours: estimatedMap[dev.userId] ?? 0,
    actualHours: actualMap[dev.userId] ?? 0,
    hourlyRate: dev.hourlyRate,
    currency: dev.currency ?? 'USD',
    estimatedCost: (estimatedMap[dev.userId] ?? 0) * Number(dev.hourlyRate ?? 0),
    actualCost: ((actualMap[dev.userId] ?? 0) / 60) * Number(dev.hourlyRate ?? 0),
  }))

  const member = await getProjectMember(projectId, userId)
  if (member.scrumRole === 'DEVELOPER') {
    return stripCostFields(result)
  }
  return result
}
```

### Pattern 2: TimeLog Aggregation by Developer
**What:** Sum `durationMinutes` grouped by `userId` within a project/sprint scope.
**When to use:** Actual hours calculation in `getCostBreakdown`.
**Example:**
```javascript
// Source: Prisma docs (prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing)
// Extended from existing getTotalTime() pattern in time-logs.service.js
const actualHoursRaw = await prisma.timeLog.groupBy({
  by: ['userId'],
  where: {
    task: {
      projectId,
      ...(sprintId ? { sprintId } : {}),
    },
    durationMinutes: { not: null },
  },
  _sum: { durationMinutes: true },
})
// actualHoursRaw = [{ userId: 'x', _sum: { durationMinutes: 480 } }, ...]
// Convert minutes to hours: durationMinutes / 60
```

### Pattern 3: Estimated Hours Aggregation by Developer
**What:** Sum `estimatedHours` grouped by `assigneeId` for tasks in a sprint.
**When to use:** Estimated hours calculation in `getCostBreakdown`.
**Example:**
```javascript
// Source: Prisma docs aggregation pattern
const estimatedRaw = await prisma.task.groupBy({
  by: ['assigneeId'],
  where: {
    projectId,
    ...(sprintId ? { sprintId } : {}),
    assigneeId: { not: null },
    estimatedHours: { not: null },
  },
  _sum: { estimatedHours: true },
})
// estimatedRaw = [{ assigneeId: 'x', _sum: { estimatedHours: 8.5 } }, ...]
```

### Pattern 4: Prisma Decimal Field Handling
**What:** `hourlyRate` is `Decimal?` in Prisma. Decimal values come back as `Prisma.Decimal` objects, not plain JavaScript `number`. Must call `Number(rate)` or `rate.toNumber()` before arithmetic.
**When to use:** Any multiplication involving `hourlyRate`.
**Example:**
```javascript
// Source: Prisma docs — Decimal type is a class, not a primitive
const rate = companyMember.hourlyRate  // Prisma.Decimal | null
const rateNum = rate ? Number(rate) : 0
const estimatedCost = estimatedHours * rateNum
```
**Risk if ignored:** Silent NaN in cost calculations. [VERIFIED: prisma.io docs behavior]

### Pattern 5: Companies Module Extension
**What:** Add rate management to the existing companies module following its established controller/service pattern.
**When to use:** PATCH /api/companies/:companyId/members/:userId/rate
**Example:**
```javascript
// Service (follows companies.service.js pattern exactly)
export async function updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  // OR: check if caller is SM/PO on any project in the company — but CompanyAdmin is simpler
  // Decision: use requireCompanyAdmin (OWNER/ADMIN only) — see rationale below
  return prisma.companyMember.update({
    where: { companyId_userId: { companyId, userId: targetUserId } },
    data: { hourlyRate, currency },
  })
}
```

### Anti-Patterns to Avoid
- **Returning raw TimeLog arrays to client:** The cost endpoint must return pre-computed `{ estimatedHours, actualHours, estimatedCost, actualCost }` per developer — not raw logs. Returning raw arrays is the TimePage.jsx anti-pattern.
- **Client-side role check for cost field visibility:** `if (user.scrumRole !== 'DEVELOPER') showCostColumns` is insufficient. The check must be server-side. The client should render cost columns only if they are present in the response (data-driven, not role-driven).
- **JavaScript Decimal arithmetic without conversion:** `hourlyRate * estimatedHours` where `hourlyRate` is a Prisma Decimal object will produce `NaN`. Always call `Number(hourlyRate)` first.
- **Fetching all company members' rates when only project members are needed:** Filter to project member `userId`s before joining company member rates; otherwise cross-company data could appear.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Permission enforcement for rate endpoint | Inline role check | `getCompanyMember` + `requireCompanyAdmin` from `permissions.js` | Same guard already used throughout companies.service.js |
| Tenant isolation for cost endpoint | Manual companyId check | `requireSameCompany(project, userId)` from `permissions.js` | One missed guard = cross-tenant cost data leak |
| Currency conversion | Exchange rate API | No conversion needed — store and display rate in user-specified currency | Beta scope; multi-currency conversion is out of scope |
| Pagination on cost view | Custom pagination | N/A — cost view is per-project, bounded by team size | Max ~20 developers per project at beta scale |

**Key insight:** The cost module is thin. All hard problems (auth, tenant isolation, role checks) are already solved in `permissions.js`. The novel work is: (1) the Decimal migration, (2) the two groupBy queries, (3) the application-layer multiply, (4) the server-side strip.

---

## Common Pitfalls

### Pitfall 1: DEVELOPER Can Read Cost Data from Raw API Response
**What goes wrong:** Cost fields included in the response but hidden in the UI via `v-if` / conditional render. Developer opens DevTools network tab and reads `hourlyRate` and cost totals.
**Why it happens:** Client-side role check feels sufficient because it controls visibility, but it does not control the payload.
**How to avoid:** Strip `hourlyRate`, `estimatedCost`, `actualCost` in `getCostBreakdown` before returning when `member.scrumRole === 'DEVELOPER'`. The client `CostPage.jsx` renders cost columns only if the `estimatedCost` key is present in the first item of the breakdown array — this makes the client data-driven, not role-driven.
**Warning signs:** Any network response to a DEVELOPER-role session that contains `hourlyRate` or `estimatedCost` fields.

### Pitfall 2: Prisma Decimal Arithmetic Produces NaN
**What goes wrong:** `hourlyRate` column is `Decimal?` in Prisma. The ORM returns a `Prisma.Decimal` class instance (an object with `.toNumber()` method), not a JavaScript number primitive. Multiplying it directly with a Float produces `NaN` silently.
**Why it happens:** JavaScript's `*` operator tries to coerce an object to a number but `Prisma.Decimal` does not auto-coerce.
**How to avoid:** `const rateNum = companyMember.hourlyRate ? Number(companyMember.hourlyRate) : 0` — always convert before arithmetic.
**Warning signs:** Cost columns showing `NaN` or `0` when rate is set.

### Pitfall 3: Missing `requireSameCompany` in Cost Endpoint
**What goes wrong:** User from Company B provides a valid `projectId` belonging to Company A. The cost endpoint returns developer rates for Company A if only project membership is checked.
**Why it happens:** New module written without following the established service function pattern from CLAUDE.md.
**How to avoid:** `getCostBreakdown` must call `requireSameCompany(project, userId)` as its first action after loading the project, matching the pattern in every existing service file.
**Warning signs:** Cross-company data leak test returns 200 instead of 403.

### Pitfall 4: Cost Aggregation Scope Ambiguity (No Sprint Filter)
**What goes wrong:** `getCostBreakdown` without a sprint filter returns lifetime cost across all sprints. For a project running multiple sprints, this makes the "sprint cost" view meaningless.
**Why it happens:** `sprintId` query param treated as optional without a default behavior decision.
**How to avoid:** Make `sprintId` optional but document behavior: when omitted, returns project-wide totals. When provided, scopes both time logs and tasks to that sprint. The `CostPage.jsx` should default to the active sprint if one exists.
**Warning signs:** Cost numbers much larger than expected, inconsistent with sprint task list.

### Pitfall 5: Rate-Setting Permission Ambiguity (SM vs. Company Admin)
**What goes wrong:** ROADMAP says "SM or company ADMIN only" for rate management, but these are different permission systems (`scrumRole` vs. `CompanyRole`). A SM is a project-level role; company ADMIN is a company-level role. A user could be SM on Project A but have no company admin rights.
**Why it happens:** ROADMAP mixes two permission dimensions.
**How to avoid:** The rate endpoint is `PATCH /api/companies/:companyId/members/:userId/rate` — scoped to the company, not a project. The guard should use `requireCompanyAdmin` (checks `CompanyRole.OWNER` or `CompanyRole.ADMIN`). Scrum Master role is project-scoped and not visible from the company context. This matches the existing `companies.service.js` pattern for all other company mutations.
**Warning signs:** `getProjectMember` called in `companies.service.updateMemberRate` — wrong guard for company-level endpoint.

### Pitfall 6: `estimatedHours` in Schema vs. UI — Already Present
**What goes wrong:** Planner assumes `estimatedHours` needs a schema migration.
**Why it happens:** The field was added in a prior migration but the UI form never wired it.
**How to avoid:** `Task.estimatedHours Float?` is already in the current `schema.prisma` (line 180, verified). No migration needed for this field. The work is: (1) add to the Zod schema in `tasks.controller.js`, (2) wire to the task form, (3) display in task detail drawer. **Only `CompanyMember.hourlyRate` and `CompanyMember.currency` need a new migration.**
**Warning signs:** Plan includes a migration step to add `estimatedHours` to Task — that migration already ran.

---

## Code Examples

### Verified: TimeLog aggregate pattern (already in codebase)
```javascript
// Source: server/src/modules/time-logs/time-logs.service.js:getTotalTime
const result = await prisma.timeLog.aggregate({
  where: { taskId, durationMinutes: { not: null } },
  _sum: { durationMinutes: true },
})
return { totalMinutes: result._sum.durationMinutes ?? 0 }
```
The cost module extends this to `groupBy(['userId'])` scoped to a project/sprint.

### Verified: Prisma groupBy pattern (official docs)
```javascript
// Source: prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing
const grouped = await prisma.timeLog.groupBy({
  by: ['userId'],
  where: { task: { projectId } },
  _sum: { durationMinutes: true },
})
// Returns: [{ userId: 'abc', _sum: { durationMinutes: 480 } }]
```

### Verified: CompanyMember update pattern (already in codebase)
```javascript
// Source: server/src/modules/companies/companies.service.js — update pattern
await prisma.companyMember.update({
  where: { companyId_userId: { companyId, userId: targetUserId } },
  data: { role: newRole },
})
// Extend this pattern to add: data: { hourlyRate, currency }
```

### Verified: Full service guard sequence (matches all existing services)
```javascript
// Source: companies.service.js + permissions.js patterns
export async function updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  return prisma.companyMember.update({
    where: { companyId_userId: { companyId, userId: targetUserId } },
    data: { hourlyRate: hourlyRate ?? null, currency: currency ?? 'USD' },
    include: { user: { select: { id: true, name: true, email: true } } },
  })
}
```

### Verified: Prisma migration for Decimal field
```prisma
// Source: Prisma schema.prisma conventions (verified in existing schema)
model CompanyMember {
  // ... existing fields ...
  hourlyRate  Decimal?  @db.Decimal(10, 2)
  currency    String?   @default("USD")
}
```
`@db.Decimal(10, 2)` is standard for financial values — 10 total digits, 2 decimal places. [CITED: prisma.io docs — Decimal type]

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `estimatedHours` missing from Task | `Task.estimatedHours Float?` already in schema | Phase 2/3 migration | No migration needed — field exists, just needs UI wiring |
| No cost module | Must create `server/src/modules/cost/` | Phase 4 | New module following established routes→controller→service pattern |
| No rate data on CompanyMember | Add `hourlyRate Decimal?` + `currency String?` | Phase 4 migration | Requires one new Prisma migration |

**Deprecated/outdated:**
- None relevant to Phase 4.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The `PATCH /rate` endpoint should use `requireCompanyAdmin` (not `requireScrumMasterOrAbove`) because the endpoint is company-scoped, not project-scoped | Common Pitfalls / Pitfall 5 | If SM role should also be allowed to set rates, the guard needs to check both `CompanyRole` and project-level `scrumRole` — more complex, two DB reads |
| A2 | `sprintId` is optional on the cost endpoint; omitting it returns project-wide totals | Common Pitfalls / Pitfall 4 | If the product decision is that sprint filter is required, the endpoint should return 400 when `sprintId` is missing |
| A3 | `@db.Decimal(10, 2)` is appropriate precision for hourly rates | Code Examples | Rates above 99,999,999.99/hr would overflow, which is acceptable for beta |

**Three assumptions — low risk, but the planner should verify A1 (permission model choice for rate endpoint) with the architectural constraints in CLAUDE.md before writing the plan.**

---

## Open Questions (RESOLVED)

1. **Rate endpoint permission: CompanyAdmin vs. ScrumMasterOrAbove?**
   - What we know: ROADMAP says "SM or company ADMIN only." SM is a `scrumRole` on `ProjectMember`; ADMIN is a `role` on `CompanyMember`. These are different tables.
   - What's unclear: Should a SCRUM_MASTER who is not a company ADMIN be able to set rates? This would require fetching all project memberships in the company to check if caller is SM on any project.
   - Recommendation: Use `requireCompanyAdmin` only (simpler, consistent with other company mutations). If product decides SM should also manage rates, add a secondary check — but keep it out of Phase 4 scope.

2. **Cost view: active sprint default or all-time?**
   - What we know: CostPage.jsx needs a sprint selector or defaults to something.
   - What's unclear: The success criteria say "project cost view" without specifying sprint scope.
   - Recommendation: Default to active sprint if one exists; show project-wide totals if no active sprint. Include a sprint selector dropdown on the page populated from `useSprintStore`.

---

## Environment Availability

Step 2.6: SKIPPED (no new external dependencies — all tools already present in server/ and client/).

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.4 |
| Config file | none (inline in package.json scripts: `"test": "vitest run"`) |
| Quick run command | `cd server && npx vitest run tests/cost.test.js` |
| Full suite command | `cd server && npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| COST-01 | `estimatedHours` field accepted by task create/update controller | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-02 | TimeLog `durationMinutes` summed correctly in cost breakdown | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-03 | `updateMemberRate` rejects non-admin caller with 403 | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-03 | `updateMemberRate` stores `hourlyRate` and `currency` | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-04 | `getCostBreakdown` returns `estimatedCost` for SM/PO caller | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-05 | `getCostBreakdown` returns `actualCost` for SM/PO caller | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-06 | `getCostBreakdown` strips `hourlyRate`, `estimatedCost`, `actualCost` for DEVELOPER caller | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |
| COST-06 | DEVELOPER response body does NOT contain `hourlyRate` key | unit | `npx vitest run tests/cost.test.js` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `cd server && npx vitest run tests/cost.test.js`
- **Per wave merge:** `cd server && npx vitest run`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `server/tests/cost.test.js` — covers COST-01 through COST-06 (all 8 test cases above)
- [ ] Mock entries for `prisma.companyMember.update`, `prisma.timeLog.groupBy`, `prisma.task.groupBy`, `prisma.companyMember.findMany` in the mock factory

*(No existing test infrastructure gaps — vitest is already configured and all other test files use the same `vi.mock('../src/lib/prisma.js')` pattern that cost tests will follow.)*

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Existing JWT auth unchanged |
| V3 Session Management | no | Unchanged from Phase 1 |
| V4 Access Control | yes | `requireCompanyAdmin` for rate endpoint; server-side role strip for cost data |
| V5 Input Validation | yes | Zod schema in cost.controller.js and companies.controller.updateMemberRate |
| V6 Cryptography | no | No new crypto |

### Known Threat Patterns for this Phase

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| DEVELOPER reads cost data via raw API response | Information Disclosure | Server-side strip of cost fields before serialization (COST-06 constraint) |
| Cross-tenant cost data via projectId guessing | Information Disclosure | `requireSameCompany(project, userId)` in `getCostBreakdown` |
| Rate set by non-admin via PATCH /rate | Elevation of Privilege | `requireCompanyAdmin` guard in `updateMemberRate` |
| Negative or unreasonably large hourly rate | Tampering | Zod validation: `z.number().min(0).max(99999)` on `hourlyRate` input |

---

## Sources

### Primary (HIGH confidence)
- Codebase direct inspection: `server/prisma/schema.prisma` — verified `Task.estimatedHours Float?` already exists (line 180)
- Codebase direct inspection: `server/src/modules/companies/companies.service.js` — established pattern for `updateMemberRate`
- Codebase direct inspection: `server/src/modules/time-logs/time-logs.service.js` — `getTotalTime` uses `prisma.timeLog.aggregate` with `_sum.durationMinutes` — verified base pattern for cost aggregation
- Codebase direct inspection: `server/src/lib/permissions.js` — all guard functions verified, `requireCompanyAdmin` confirmed present
- Codebase direct inspection: `server/src/app.js` — route registration pattern confirmed
- Codebase direct inspection: `client/src/App.jsx` — route registration pattern confirmed
- Codebase direct inspection: `client/src/constants/enums.js` + `server/src/lib/enums.js` — ScrumRole confirmed in both, no new enums needed for Phase 4
- [CITED: prisma.io/docs/orm/prisma-client/queries/aggregation-grouping-summarizing] — `groupBy` with `_sum`, Decimal aggregate behavior

### Secondary (MEDIUM confidence)
- WebSearch + official prisma.io docs verification: Prisma `Decimal` type returns `Prisma.Decimal` object requiring `Number()` conversion before arithmetic

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in codebase, versions verified from package.json
- Schema changes: HIGH — `Task.estimatedHours` presence verified by direct schema read; `CompanyMember` migration is standard Prisma Decimal addition
- Architecture: HIGH — cost module design follows established patterns verified across 10+ existing service files
- Role strip pattern (COST-06): HIGH — pattern derived from CLAUDE.md locked decision + `permissions.js` scrumRole field verified
- Prisma Decimal arithmetic pitfall: HIGH — verified from official Prisma docs behavior
- Test infrastructure: HIGH — vitest already configured, all test files use identical mock pattern

**Research date:** 2026-04-20
**Valid until:** 2026-05-20 (stable stack; Prisma API is stable, no breaking changes expected)

---

## Project Constraints (from CLAUDE.md)

These directives are extracted from `./CLAUDE.md` and are authoritative. The plan MUST comply with all of them.

| Directive | Applies to Phase 4 | Impact |
|-----------|-------------------|--------|
| No TypeScript — JavaScript only | All files | No `.ts` files created |
| Module pattern: routes → controller → service | `cost/` module | `cost.routes.js`, `cost.controller.js`, `cost.service.js` |
| Every exported service function calls permissions guard first | `getCostBreakdown`, `updateMemberRate` | `getProjectMember` / `requireProjectMember` / `requireSameCompany` first in `getCostBreakdown`; `getCompanyMember` / `requireCompanyAdmin` first in `updateMemberRate` |
| `requireSameCompany` for every service accepting `projectId` | `getCostBreakdown` | Must call `requireSameCompany(project, userId)` |
| Cost data stripped server-side for DEVELOPER role | `getCostBreakdown` | Strip `hourlyRate`, `estimatedCost`, `actualCost` before return |
| Emit via `emitToProject()` | Rate update | Rate change does not require real-time emit (no sprint-state side effect); emit is optional for this phase |
| Enums in `server/src/lib/enums.js` AND `client/src/constants/enums.js` | Phase 4 | No new enum values needed for Phase 4 |
| `prisma.$transaction` for state transitions with side effects | N/A | No transactional state transitions in Phase 4 (rate update is a simple UPDATE) |
| Analytics: Prisma aggregate queries, never raw arrays + JS filter | `getCostBreakdown` | `groupBy` for time logs and tasks; application-layer multiply is acceptable because result set is O(developers), not O(tasks) |
| `server/src/lib/enums.js` mirrors Prisma enums | Phase 4 | No new Prisma enums needed |
