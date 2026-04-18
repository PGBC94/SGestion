import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    companyMember: { findUnique: vi.fn(), delete: vi.fn() },
    company: { create: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { removeMember } from '../src/modules/companies/companies.service.js'

describe('TENT-01: company creation', () => {
  it('TODO: createCompany creates company and OWNER membership in transaction', async () => {
    // Integration test: call createCompany(userId, { name: 'Test Co' })
    // verify company row created, companyMember row created with role OWNER
    expect(true).toBe(true)
  })

  it('TODO: getUserCompanies returns companies the user belongs to', async () => {
    expect(true).toBe(true)
  })
})

describe('TENT-02: company member invite', () => {
  it('TODO: inviteMember creates CompanyMember for existing user by email', async () => {
    expect(true).toBe(true)
  })

  it('TODO: inviteMember returns 404 if email not found', async () => {
    expect(true).toBe(true)
  })

  it('TODO: inviteMember returns 403 if caller is not ADMIN or OWNER', async () => {
    expect(true).toBe(true)
  })

  it('TODO: inviteMember returns 409 if user already a member', async () => {
    expect(true).toBe(true)
  })
})

describe('CR-02: removeMember OWNER protection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('removeMember returns 400 when target is company OWNER', async () => {
    prisma.companyMember.findUnique
      .mockResolvedValueOnce({ userId: 'admin-1', companyId: 'c-1', role: 'ADMIN' })  // caller
      .mockResolvedValueOnce({ userId: 'owner-1', companyId: 'c-1', role: 'OWNER' }) // target
    await expect(removeMember('c-1', 'admin-1', 'owner-1')).rejects.toMatchObject({ status: 400 })
  })

  it('removeMember succeeds when target is a regular MEMBER', async () => {
    prisma.companyMember.findUnique
      .mockResolvedValueOnce({ userId: 'admin-1', companyId: 'c-1', role: 'ADMIN' })
      .mockResolvedValueOnce({ userId: 'member-1', companyId: 'c-1', role: 'MEMBER' })
    prisma.companyMember.delete.mockResolvedValue({})
    await expect(removeMember('c-1', 'admin-1', 'member-1')).resolves.not.toThrow()
  })
})
