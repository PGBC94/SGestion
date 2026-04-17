# Testing Patterns

**Analysis Date:** 2026-04-17

## Test Framework

**Runner:** None installed

No test framework, test runner, or assertion library is present in either workspace. Neither `client/package.json` nor `server/package.json` list Jest, Vitest, Mocha, or any other test dependency.

**Config files:** None — no `jest.config.*`, `vitest.config.*`, or equivalent found.

**Test files:** None — no `*.test.*` or `*.spec.*` files exist anywhere in the codebase.

**Run Commands:**
```bash
# No test commands defined
# Neither workspace has a "test" script in package.json
```

## Test File Organization

**Location:** Not applicable — no tests exist.

**Naming:** No convention established.

## Test Structure

No tests have been written. The codebase is fully untested.

## Mocking

**Framework:** None configured.

No mocking utilities are installed or referenced.

## Fixtures and Factories

**Test Data:** None defined.

## Coverage

**Requirements:** None enforced.

**Coverage tooling:** Not installed.

## Test Types

**Unit Tests:** Not present.

**Integration Tests:** Not present.

**E2E Tests:** Not present.

## Recommended Testing Approach

Given the codebase structure, the following approach is recommended when tests are added:

**Server (Node.js ES Modules):**
- Use **Vitest** — compatible with `"type": "module"`, zero-config for ESM, fast
- Co-locate test files alongside source: `auth.service.test.js` next to `auth.service.js`
- Unit test services in isolation by mocking `../../lib/prisma.js`
- Integration test controllers using `supertest` against the Express `app`

**Client (React + Vite):**
- Use **Vitest** + `@testing-library/react` — natively supported by Vite ecosystem
- Co-locate test files: `TaskCard.test.jsx` next to `TaskCard.jsx`
- Mock Zustand stores using `vi.mock('../../stores/useTaskStore.js')`
- Mock API modules using `vi.mock('../../api/tasks.api.js')`

**Priority areas for first tests (highest risk, no coverage):**
1. `server/src/modules/auth/auth.service.js` — token generation, bcrypt, refresh token logic
2. `server/src/config/env.js` — Zod validation, process.exit on invalid env
3. `server/src/middlewares/auth.middleware.js` — JWT verification, 401 responses
4. `client/src/api/axios.js` — interceptor token refresh and retry logic (complex, failure-prone)
5. `server/src/modules/tasks/tasks.service.js` — reorderTasks transaction, addLabel duplicate guard

**Async testing pattern to adopt:**
```js
// Vitest example
import { describe, it, expect, vi, beforeEach } from 'vitest'

describe('auth.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('throws 409 when email already registered', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: '1' })
    await expect(register({ email: 'x@x.com', password: 'pass', name: 'X' }))
      .rejects.toMatchObject({ status: 409 })
  })
})
```

**Error testing pattern to adopt:**
```js
it('throws 401 on invalid credentials', async () => {
  vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
  const err = await login({ email: 'x@x.com', password: 'wrong' }).catch(e => e)
  expect(err.status).toBe(401)
  expect(err.message).toMatch(/inválidas/)
})
```

---

*Testing analysis: 2026-04-17*
