import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn(), findMany: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
    sprintMetric: { createMany: vi.fn(), findMany: vi.fn() },
    sprint: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { getSprintAnalytics, snapshotSprintMetrics } from '../src/modules/analytics/analytics.service.js'

// ─── ANLT-01: snapshotSprintMetrics computes velocity ────────────────────────

describe('ANLT-01: snapshotSprintMetrics writes velocity (sum storyPoints DONE) per developer', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls sprintMetric.createMany with velocity = sum of storyPoints DONE per developer', async () => {
    // First groupBy call: all task devs in sprint
    prisma.task.groupBy
      .mockResolvedValueOnce([{ assigneeId: 'dev-1' }])         // all devs
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _sum: { storyPoints: 8 } }]) // velocity DONE
      .mockResolvedValue([])                                     // remaining calls → empty

    prisma.sprintMetric.createMany.mockResolvedValue({ count: 1 })

    await snapshotSprintMetrics('sp-1', prisma)

    expect(prisma.sprintMetric.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ userId: 'dev-1', velocity: 8 }),
        ]),
      })
    )
  })
})

// ─── ANLT-02: snapshotSprintMetrics computes commitmentRate ──────────────────

describe('ANLT-02: snapshotSprintMetrics writes commitmentRate = doneCommitted/committedTasks', () => {
  beforeEach(() => vi.clearAllMocks())

  it('computes commitmentRate = 0.5 when 2 of 4 committed tasks are DONE', async () => {
    prisma.task.groupBy
      .mockResolvedValueOnce([{ assigneeId: 'dev-1' }])                                   // all devs
      .mockResolvedValueOnce([])                                                           // velocity DONE (0 pts)
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _sum: { storyPoints: 5 } }])        // committedPoints
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _count: { _all: 2 } }])             // doneCommitted
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _count: { _all: 4 } }])             // committedTasks
      .mockResolvedValueOnce([])                                                           // qualityPass
      .mockResolvedValue([])                                                               // reviewed

    prisma.sprintMetric.createMany.mockResolvedValue({ count: 1 })

    await snapshotSprintMetrics('sp-1', prisma)

    expect(prisma.sprintMetric.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ commitmentRate: 0.5 }),
        ]),
      })
    )
  })

  it('sets commitmentRate = 0 when no tasks were committed (zero denominator guard)', async () => {
    prisma.task.groupBy
      .mockResolvedValueOnce([{ assigneeId: 'dev-1' }]) // all devs
      .mockResolvedValue([])                             // all remaining calls return empty

    prisma.sprintMetric.createMany.mockResolvedValue({ count: 1 })

    await snapshotSprintMetrics('sp-1', prisma)

    expect(prisma.sprintMetric.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ commitmentRate: 0 }),
        ]),
      })
    )
  })
})

// ─── ANLT-03: snapshotSprintMetrics uses firstReviewPassedAt for qualityRate ─

describe('ANLT-03: snapshotSprintMetrics uses firstReviewPassedAt not AC state for qualityRate', () => {
  beforeEach(() => vi.clearAllMocks())

  it('computes qualityRate = 0.5 when 1 of 2 reviewed tasks have firstReviewPassedAt', async () => {
    prisma.task.groupBy
      .mockResolvedValueOnce([{ assigneeId: 'dev-1' }])                        // all devs
      .mockResolvedValueOnce([])                                               // velocity DONE
      .mockResolvedValueOnce([])                                               // committedPoints
      .mockResolvedValueOnce([])                                               // doneCommitted
      .mockResolvedValueOnce([])                                               // committedTasks
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _count: { _all: 1 } }]) // qualityPass
      .mockResolvedValueOnce([{ assigneeId: 'dev-1', _count: { _all: 2 } }]) // reviewed

    prisma.sprintMetric.createMany.mockResolvedValue({ count: 1 })

    await snapshotSprintMetrics('sp-1', prisma)

    expect(prisma.sprintMetric.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ qualityRate: 0.5 }),
        ]),
      })
    )
  })
})

// ─── ANLT-04: getSprintAnalytics role-gate — DEVELOPER sees only own row ─────

describe('ANLT-04: getSprintAnalytics returns only calling developer row when scrumRole is DEVELOPER', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns only the calling developer row when scrumRole is DEVELOPER', async () => {
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'DEVELOPER', role: 'MEMBER', userId: 'dev-1' })
    prisma.sprint.findUnique.mockResolvedValue({ id: 'sp-1', projectId: 'proj-1', status: 'COMPLETED' })
    prisma.sprintMetric.findMany.mockResolvedValue([
      { userId: 'dev-1', velocity: 5, committed: 8, commitmentRate: 0.6, qualityRate: 1.0 },
      { userId: 'dev-other', velocity: 3, committed: 4, commitmentRate: 0.75, qualityRate: 0.5 },
    ])

    const result = await getSprintAnalytics('proj-1', 'sp-1', 'dev-1')

    expect(result).toHaveLength(1)
    expect(result[0].userId).toBe('dev-1')
  })
})

// ─── ANLT-05a: getSprintAnalytics returns 404 for missing project ─────────────

describe('ANLT-05: getSprintAnalytics throws 404 when project does not exist', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws 404 when project does not exist', async () => {
    prisma.project.findUnique.mockResolvedValue(null)

    await expect(getSprintAnalytics('bad-id', null, 'user-1')).rejects.toMatchObject({ status: 404 })
  })
})

// ─── ANLT-05b: snapshotSprintMetrics calls createMany with skipDuplicates ────

describe('ANLT-05: snapshotSprintMetrics calls sprintMetric.createMany with skipDuplicates: true', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls sprintMetric.createMany with skipDuplicates: true', async () => {
    prisma.task.groupBy
      .mockResolvedValueOnce([{ assigneeId: 'dev-1' }]) // all devs
      .mockResolvedValue([])                             // all remaining groupBy calls return empty

    prisma.sprintMetric.createMany.mockResolvedValue({ count: 1 })

    await snapshotSprintMetrics('sp-1', prisma)

    expect(prisma.sprintMetric.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true })
    )
  })
})
