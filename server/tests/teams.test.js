import { describe, it, expect, vi } from 'vitest'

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
  it('TODO: assignToProject creates TeamProject join row', async () => {
    expect(true).toBe(true)
  })

  it('TODO: assignToProject auto-creates ProjectMember rows for all team members with role MEMBER', async () => {
    expect(true).toBe(true)
  })

  it('TODO: assignToProject upserts ProjectMember — does not downgrade existing OWNER/ADMIN role', async () => {
    expect(true).toBe(true)
  })
})
