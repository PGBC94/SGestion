import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    team: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { assignToProject } from '../src/modules/teams/teams.service.js'

describe('TENT-03: team creation and membership', () => {
  it('TODO: createTeam creates a team scoped to the company', async () => {
    expect(true).toBe(true)
  })

  it('TODO: addTeamMember requires target user to be a company member first', async () => {
    expect(true).toBe(true)
  })

  it('TODO: addTeamMember returns 409 if already a team member', async () => {
    expect(true).toBe(true)
  })
})

describe('TENT-04: team-to-project assignment', () => {
  beforeEach(() => vi.clearAllMocks())

  it('assignToProject returns 403 for cross-company project (CR-01)', async () => {
    prisma.team.findUnique.mockResolvedValue({
      id: 't-1', companyId: 'company-A', members: [],
    })
    prisma.companyMember.findUnique.mockResolvedValue({
      userId: 'caller', companyId: 'company-A', role: 'ADMIN',
    })
    prisma.project.findUnique.mockResolvedValue({ id: 'p-1', companyId: 'company-B' })

    await expect(assignToProject('t-1', 'caller', 'p-1')).rejects.toMatchObject({ status: 403 })
  })

  it('TODO: assignToProject auto-creates ProjectMember rows for all team members with role MEMBER', async () => {
    expect(true).toBe(true)
  })

  it('TODO: assignToProject upserts ProjectMember — does not downgrade existing OWNER/ADMIN role', async () => {
    expect(true).toBe(true)
  })
})
