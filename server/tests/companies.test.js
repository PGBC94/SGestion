import { describe, it, expect, vi } from 'vitest'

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
