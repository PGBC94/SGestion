import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    team: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    timeLog: { findUnique: vi.fn() },
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { assignToProject } from '../src/modules/teams/teams.service.js'
import { updateLog, deleteLog } from '../src/modules/time-logs/time-logs.service.js'

describe('TENT-05: cross-company access blocked', () => {
  beforeEach(() => vi.clearAllMocks())

  it('assignToProject returns 403 when project belongs to a different company (CR-01)', async () => {
    prisma.team.findUnique.mockResolvedValue({
      id: 'team-1', companyId: 'company-A', members: [],
    })
    // caller is ADMIN in company-A
    prisma.companyMember.findUnique.mockResolvedValue({
      userId: 'caller', companyId: 'company-A', role: 'ADMIN',
    })
    // project belongs to company-B — cross-company attempt
    prisma.project.findUnique.mockResolvedValue({
      id: 'proj-1', companyId: 'company-B',
    })

    await expect(assignToProject('team-1', 'caller', 'proj-1')).rejects.toMatchObject({
      status: 403,
    })
  })

  it('updateLog returns 403 when log belongs to a different user (CR-03)', async () => {
    // log owned by 'other-user', caller is 'requester'
    prisma.timeLog.findUnique.mockResolvedValue({
      id: 'log-1', userId: 'other-user',
      task: { projectId: 'proj-1' },
    })
    // project has companyId null — requireSameCompany passes immediately
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    // requester is a non-VIEWER project member
    prisma.projectMember.findUnique.mockResolvedValue({
      userId: 'requester', projectId: 'proj-1', role: 'MEMBER',
    })

    await expect(updateLog('log-1', 'requester', {})).rejects.toMatchObject({ status: 403 })
  })

  it('deleteLog returns 403 when log belongs to a different user (CR-03)', async () => {
    prisma.timeLog.findUnique.mockResolvedValue({
      id: 'log-1', userId: 'other-user',
      task: { projectId: 'proj-1' },
    })
    prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
    prisma.projectMember.findUnique.mockResolvedValue({
      userId: 'requester', projectId: 'proj-1', role: 'MEMBER',
    })

    await expect(deleteLog('log-1', 'requester')).rejects.toMatchObject({ status: 403 })
  })
})
