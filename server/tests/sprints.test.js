import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    sprint: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { requireScrumMasterOrAbove, requireProductOwner } from '../src/lib/permissions.js'

// ─── ROLE-01 / ROLE-02: requireScrumMasterOrAbove ────────────────────────────

describe('ROLE-01: requireScrumMasterOrAbove throws 403 for DEVELOPER', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 403 when scrumRole is DEVELOPER', () => {
    const member = { scrumRole: 'DEVELOPER' }
    expect(() => requireScrumMasterOrAbove(member)).toThrow()
    try { requireScrumMasterOrAbove(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('throws 403 when scrumRole is VIEWER', () => {
    const member = { scrumRole: 'VIEWER' }
    expect(() => requireScrumMasterOrAbove(member)).toThrow()
    try { requireScrumMasterOrAbove(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('throws 403 when member is null', () => {
    expect(() => requireScrumMasterOrAbove(null)).toThrow()
    try { requireScrumMasterOrAbove(null) } catch (err) {
      expect(err.status).toBe(403)
    }
  })
})

describe('ROLE-02: requireScrumMasterOrAbove does not throw for SM or PO', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not throw when scrumRole is SCRUM_MASTER', () => {
    const member = { scrumRole: 'SCRUM_MASTER' }
    expect(() => requireScrumMasterOrAbove(member)).not.toThrow()
  })

  it('does not throw when scrumRole is PRODUCT_OWNER', () => {
    const member = { scrumRole: 'PRODUCT_OWNER' }
    expect(() => requireScrumMasterOrAbove(member)).not.toThrow()
  })
})

// ─── ROLE-03: requireProductOwner ────────────────────────────────────────────

describe('ROLE-03: requireProductOwner guard', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 403 when scrumRole is DEVELOPER', () => {
    const member = { scrumRole: 'DEVELOPER' }
    expect(() => requireProductOwner(member)).toThrow()
    try { requireProductOwner(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('throws 403 when scrumRole is SCRUM_MASTER', () => {
    const member = { scrumRole: 'SCRUM_MASTER' }
    expect(() => requireProductOwner(member)).toThrow()
    try { requireProductOwner(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('throws 403 when member is null', () => {
    expect(() => requireProductOwner(null)).toThrow()
    try { requireProductOwner(null) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('does not throw when scrumRole is PRODUCT_OWNER', () => {
    const member = { scrumRole: 'PRODUCT_OWNER' }
    expect(() => requireProductOwner(member)).not.toThrow()
  })
})

// ─── ROLE-05: startSprint rejects DEVELOPER (service stub) ───────────────────

it.todo('ROLE-05: startSprint rejects with 403 when member has DEVELOPER scrumRole')

// ─── SPRT-02: startSprint rejects duplicate ACTIVE sprint (service stub) ─────

it.todo('SPRT-02: startSprint rejects with 409 when an ACTIVE sprint already exists for project')

// ─── SPRT-04: completeSprint resolves and non-DONE tasks unlinked (service stub) ─

it.todo('SPRT-04: completeSprint resolves and non-DONE task sprintId is set to null')

// ─── SPRT-05: updateTask returns 422 for storyPoints on ACTIVE sprint (service stub) ─

it.todo('SPRT-05: updateTask returns 422 when storyPoints sent and task.sprint.status is ACTIVE')
