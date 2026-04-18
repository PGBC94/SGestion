import { describe, it, expect } from 'vitest'

describe('TENT-05: cross-company access blocked', () => {
  it('TODO: user from Company B gets 403 accessing a project from Company A', async () => {
    // Integration test:
    // 1. Create Company A, Company B
    // 2. Create Project P scoped to Company A
    // 3. Call tasks.service.getProjectTasks(projectP.id, companyBUserId)
    // 4. Expect error with status 403
    expect(true).toBe(true)
  })

  it('TODO: legacy project (companyId=null) is accessible by any authenticated user', async () => {
    // requireSameCompany returns early when project.companyId is null
    expect(true).toBe(true)
  })

  it('TODO: requireSameCompany throws 403 when caller is not a member of project company', async () => {
    // Unit test with mocked getCompanyMember returning null
    expect(true).toBe(true)
  })
})
