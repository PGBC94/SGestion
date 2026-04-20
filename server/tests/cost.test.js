import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn(), findMany: vi.fn() },
    companyMember: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    timeLog: { groupBy: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { getCostBreakdown } from '../src/modules/cost/cost.service.js'
import { updateMemberRate } from '../src/modules/companies/companies.service.js'
import { updateTask } from '../src/modules/tasks/tasks.service.js'

// ─── COST-03: updateMemberRate guard ─────────────────────────────────────────

describe('COST-03: updateMemberRate rejects non-admin caller with 403', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 403 when caller is not a company admin', async () => {
    prisma.companyMember.findUnique.mockResolvedValue({ role: 'MEMBER', userId: 'user-caller' })
    await expect(
      updateMemberRate('comp-1', 'user-caller', 'user-target', { hourlyRate: 75, currency: 'USD' })
    ).rejects.toMatchObject({ status: 403 })
  })
})

// ─── COST-03: updateMemberRate stores rate ────────────────────────────────────

describe('COST-03: updateMemberRate stores hourlyRate and currency', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls prisma.companyMember.update with hourlyRate and currency when admin', async () => {
    prisma.companyMember.findUnique
      .mockResolvedValueOnce({ role: 'OWNER', userId: 'user-admin' })   // caller
      .mockResolvedValueOnce({ role: 'MEMBER', userId: 'user-target' }) // target
    prisma.companyMember.update.mockResolvedValue({ id: 'cm-1', hourlyRate: 75, currency: 'USD' })
    await updateMemberRate('comp-1', 'user-admin', 'user-target', { hourlyRate: 75, currency: 'USD' })
    expect(prisma.companyMember.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ hourlyRate: 75, currency: 'USD' }),
      })
    )
  })
})

// ─── COST-01: estimatedHours accepted in task update ─────────────────────────

describe('COST-01: task updateTask with estimatedHours persists via prisma.task.update', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls prisma.task.update with estimatedHours when passed in data', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'ADMIN' })
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-1',
      projectId: 'proj-1',
      sprintId: null,
      sprint: null,
      status: 'TODO',
    })
    prisma.task.update.mockResolvedValue({ id: 'task-1', estimatedHours: 4 })
    await updateTask('proj-1', 'task-1', 'user-sm', { estimatedHours: 4 })
    expect(prisma.task.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ estimatedHours: 4 }),
      })
    )
  })
})

// ─── COST-02/04: getCostBreakdown returns estimatedCost for SM ────────────────

describe('COST-04: getCostBreakdown returns estimatedCost for SM/PO caller', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns array where first item has key estimatedCost', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: 'comp-1' })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'ADMIN' })
    prisma.timeLog.groupBy.mockResolvedValue([])
    prisma.task.groupBy.mockResolvedValue([])
    prisma.projectMember.findMany.mockResolvedValue([
      { userId: 'user-1', user: { id: 'user-1', name: 'Alice' } },
    ])
    prisma.companyMember.findMany.mockResolvedValue([
      { userId: 'user-1', hourlyRate: '50.00', currency: 'USD' },
    ])
    const result = await getCostBreakdown('proj-1', null, 'user-sm')
    expect(result[0]).toHaveProperty('estimatedCost')
  })
})

// ─── COST-05: getCostBreakdown returns actualCost for SM ──────────────────────

describe('COST-05: getCostBreakdown returns actualCost for SM/PO caller', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns array where first item has key actualCost', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: 'comp-1' })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'SCRUM_MASTER', role: 'ADMIN' })
    prisma.timeLog.groupBy.mockResolvedValue([])
    prisma.task.groupBy.mockResolvedValue([])
    prisma.projectMember.findMany.mockResolvedValue([
      { userId: 'user-1', user: { id: 'user-1', name: 'Alice' } },
    ])
    prisma.companyMember.findMany.mockResolvedValue([
      { userId: 'user-1', hourlyRate: '50.00', currency: 'USD' },
    ])
    const result = await getCostBreakdown('proj-1', null, 'user-sm')
    expect(result[0]).toHaveProperty('actualCost')
  })
})

// ─── COST-06: getCostBreakdown strips hourlyRate for DEVELOPER ────────────────

describe('COST-06: getCostBreakdown strips cost fields for DEVELOPER caller', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns no hourlyRate key for DEVELOPER caller', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: 'comp-1' })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER' })
    prisma.timeLog.groupBy.mockResolvedValue([])
    prisma.task.groupBy.mockResolvedValue([])
    prisma.projectMember.findMany.mockResolvedValue([])
    prisma.companyMember.findMany.mockResolvedValue([])
    const result = await getCostBreakdown('proj-1', null, 'user-dev')
    expect(result.every((r) => !('hourlyRate' in r))).toBe(true)
  })

  it('returns no estimatedCost or actualCost keys for DEVELOPER caller', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: 'comp-1' })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER' })
    prisma.timeLog.groupBy.mockResolvedValue([])
    prisma.task.groupBy.mockResolvedValue([])
    prisma.projectMember.findMany.mockResolvedValue([])
    prisma.companyMember.findMany.mockResolvedValue([])
    const result = await getCostBreakdown('proj-1', null, 'user-dev')
    expect(result.every((r) => !('estimatedCost' in r))).toBe(true)
    expect(result.every((r) => !('actualCost' in r))).toBe(true)
  })
})

// ─── COST-06 + tenant isolation: missing project returns 404 ─────────────────

describe('COST-06: getCostBreakdown tenant isolation — missing project throws 404', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 404 when project does not exist (tenant guard path)', async () => {
    prisma.project.findUnique.mockResolvedValue(null)
    await expect(getCostBreakdown('bad-id', null, 'user-1')).rejects.toMatchObject({ status: 404 })
  })
})
