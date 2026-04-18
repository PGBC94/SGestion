import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    projectMember: {
      findUnique: vi.fn(),
    },
  },
}))

import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireOwnerOrAdmin,
} from '../src/lib/permissions.js'

describe('INFR-01: permissions.js exports', () => {
  it('getProjectMember is exported from permissions.js', () => {
    expect(typeof getProjectMember).toBe('function')
  })

  it('requireProjectMember is exported from permissions.js', () => {
    expect(typeof requireProjectMember).toBe('function')
  })

  it('requireNotViewer is exported from permissions.js', () => {
    expect(typeof requireNotViewer).toBe('function')
  })
})

describe('INFR-03: requireNotViewer enforcement', () => {
  it('throws 403 when member has VIEWER role', () => {
    const member = { role: 'VIEWER' }
    expect(() => requireNotViewer(member)).toThrow()
    try { requireNotViewer(member) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('does not throw when member has MEMBER role', () => {
    const member = { role: 'MEMBER' }
    expect(() => requireNotViewer(member)).not.toThrow()
  })

  it('does not throw when member has ADMIN role', () => {
    const member = { role: 'ADMIN' }
    expect(() => requireNotViewer(member)).not.toThrow()
  })

  it('throws 403 when member is null (no membership)', () => {
    expect(() => requireNotViewer(null)).toThrow()
    try { requireNotViewer(null) } catch (err) {
      expect(err.status).toBe(403)
    }
  })
})

describe('requireProjectMember', () => {
  it('throws 403 when member is null', () => {
    expect(() => requireProjectMember(null)).toThrow()
    try { requireProjectMember(null) } catch (err) {
      expect(err.status).toBe(403)
    }
  })

  it('does not throw when member exists', () => {
    expect(() => requireProjectMember({ role: 'MEMBER' })).not.toThrow()
  })
})
