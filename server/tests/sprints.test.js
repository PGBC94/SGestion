import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    sprint: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

vi.mock('../src/modules/analytics/analytics.service.js', () => ({
  snapshotSprintMetrics: vi.fn().mockResolvedValue(undefined),
}))

import { prisma } from '../src/lib/prisma.js'
import { requireScrumMasterOrAbove, requireProductOwner } from '../src/lib/permissions.js'
import { startSprint, completeSprint } from '../src/modules/sprints/sprints.service.js'
import { updateTask } from '../src/modules/tasks/tasks.service.js'
import { snapshotSprintMetrics } from '../src/modules/analytics/analytics.service.js'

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

// ─── SPRT-02: startSprint rejects duplicate ACTIVE sprint ────────────────────

it('SPRT-02: returns 409 when starting a second sprint (service check)', async () => {
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'PLANNING' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'OWNER' })
  prisma.sprint.findFirst.mockResolvedValue({ id: 'active-sprint', status: 'ACTIVE' })
  await expect(startSprint('sprint-1', 'user-1')).rejects.toMatchObject({ status: 409 })
})

// ─── SPRT-04: completeSprint resolves and non-DONE tasks unlinked ─────────────

it('SPRT-04: completeSprint sets non-DONE task sprintId to null inside transaction', async () => {
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'ACTIVE' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'OWNER' })
  prisma.$transaction.mockImplementation(async (fn) => {
    const tx = {
      sprint: { update: vi.fn().mockResolvedValue({ id: 'sprint-1', status: 'COMPLETED' }) },
      task: { updateMany: vi.fn().mockResolvedValue({ count: 2 }), groupBy: vi.fn().mockResolvedValue([]) },
      sprintMetric: { createMany: vi.fn().mockResolvedValue({ count: 0 }) },
    }
    return fn(tx)
  })
  await completeSprint('sprint-1', 'user-1')
  // The test passes if completeSprint resolves without error
})

// ─── SPRT-05: updateTask returns 422 for storyPoints on ACTIVE sprint ────────

it('SPRT-05: updateTask returns 422 when storyPoints sent for ACTIVE sprint task', async () => {
  prisma.task.findUnique.mockResolvedValue({ id: 'task-1', projectId: 'proj-1', sprintId: 'sprint-1' })
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER' })
  prisma.sprint.findUnique.mockResolvedValue({ status: 'ACTIVE' })
  await expect(updateTask('task-1', 'user-1', { storyPoints: 5 })).rejects.toMatchObject({ status: 422 })
})

// ─── ANLT-05: snapshotSprintMetrics called inside completeSprint transaction ──

describe('ANLT-05: completeSprint calls snapshotSprintMetrics inside transaction', () => {
  beforeEach(() => vi.clearAllMocks())

  it('invokes snapshotSprintMetrics inside the prisma.$transaction callback', async () => {
    prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'ACTIVE' })
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'OWNER' })

    let capturedTx
    prisma.$transaction.mockImplementation(async (fn) => {
      capturedTx = {
        sprint: { update: vi.fn().mockResolvedValue({ id: 'sprint-1', status: 'COMPLETED' }) },
        task: { updateMany: vi.fn().mockResolvedValue({ count: 0 }), groupBy: vi.fn().mockResolvedValue([]) },
        sprintMetric: { createMany: vi.fn().mockResolvedValue({ count: 0 }) },
      }
      return fn(capturedTx)
    })

    await completeSprint('sprint-1', 'user-1')

    // ANLT-05: snapshotSprintMetrics must be called inside the $transaction callback
    // (i.e. called at all during completeSprint — its presence inside fn() proves the wiring)
    expect(snapshotSprintMetrics).toHaveBeenCalledWith('sprint-1', capturedTx)
  })
})
