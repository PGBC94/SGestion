---
phase: 01-foundation
plan: "03"
subsystem: auth
tags: [security, refresh-token, session-management, INFR-04]
dependency_graph:
  requires: []
  provides: [refresh-token-rotation]
  affects: [auth.service, auth.controller, client-axios-interceptor]
tech_stack:
  added: []
  patterns: [prisma-transaction-atomic-delete-create, jwt-rotation]
key_files:
  modified:
    - server/src/modules/auth/auth.service.js
    - client/src/api/axios.js
  created: []
decisions:
  - "Controller already used res.json(result) passthrough pattern — no controller change required"
  - "Regex parser for JWT_REFRESH_EXPIRES_IN avoids ms package transitive availability risk"
metrics:
  duration: "~10 minutes"
  completed: "2026-04-17"
  tasks_completed: 2
  tasks_total: 2
---

# Phase 1 Plan 03: Refresh Token Rotation Summary

Atomic refresh token rotation using prisma.$transaction — delete consumed token and issue new pair in one DB transaction, with env-var-driven expiry parsing and client-side persistence of the rotated token.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Fix auth.service.js refresh token rotation | 4ab7409 | server/src/modules/auth/auth.service.js |
| 2 | Update auth controller response + client axios interceptor | 3456f30 | client/src/api/axios.js |

## What Changed

### auth.service.js

**refreshTokenExpiresAt() — lines 18-25 (was 18-21):**

Before:
```javascript
function refreshTokenExpiresAt() {
  // 7 days from now
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}
```

After:
```javascript
function refreshTokenExpiresAt() {
  const raw = env.JWT_REFRESH_EXPIRES_IN  // e.g. "7d", "2h", "30m"
  const match = /^(\d+)([smhd])$/.exec(raw)
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)  // fallback: 7 days
  const n = parseInt(match[1], 10)
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]]
  return new Date(Date.now() + n * unit)
}
```

**refresh() — lines 91-132 (was 87-110):**

Before: verified JWT, found stored token, issued new access token only, returned `{ accessToken }`.

After: verifies JWT (cheap, no DB hit), then enters `prisma.$transaction` that:
1. Finds stored token and validates expiry
2. Deletes consumed token (`tx.refreshToken.delete`)
3. Generates new access + refresh token pair
4. Creates new refresh token record (`tx.refreshToken.create`)
5. Returns `{ accessToken: newAccessToken, refreshToken: newRefreshToken }`

### axios.js

**Line added at line 67** (immediately after `localStorage.setItem('accessToken', ...)` at line 66):

```javascript
localStorage.setItem('refreshToken', data.refreshToken)  // store rotated token — INFR-04
```

Both storage operations are synchronous and in the same block — no async gap between them (T-03-03 mitigated).

### auth.controller.js

**No change required.** The `refreshToken` handler already used the passthrough pattern:
```javascript
const result = await authService.refresh(data)
res.json(result)
```

With the service now returning `{ accessToken, refreshToken }`, the controller automatically returns both fields to the client without modification.

## Controller Response Shape

Before: `{ accessToken: "eyJ..." }`

After: `{ accessToken: "eyJ...", refreshToken: "eyJ..." }`

## Deviations from Plan

None — plan executed exactly as written. The controller required no changes because it already used the passthrough pattern (`res.json(result)`).

## Known Stubs

None.

## Threat Flags

None. All four threats in the plan's threat register (T-03-01 through T-03-04) are mitigated by the changes in this plan. No new security surface was introduced.

## Self-Check: PASSED

- `server/src/modules/auth/auth.service.js` exists and contains `prisma.$transaction`
- `client/src/api/axios.js` exists and contains `localStorage.setItem('refreshToken', data.refreshToken)`
- Commit 4ab7409 exists (Task 1)
- Commit 3456f30 exists (Task 2)
