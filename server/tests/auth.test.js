import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma and jsonwebtoken before importing the service
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(),
    refreshToken: {
      findUnique: vi.fn(),
      delete: vi.fn(),
      create: vi.fn(),
    },
  },
}))

vi.mock('jsonwebtoken', () => ({
  default: {
    verify: vi.fn(),
    sign: vi.fn(() => 'new-signed-token'),
  },
}))

// Mock env config so service can load without real env vars
vi.mock('../src/config/env.js', () => ({
  env: {
    JWT_SECRET: 'test-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret',
    JWT_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
  },
}))

import { prisma } from '../src/lib/prisma.js'
import jwt from 'jsonwebtoken'

describe('INFR-04: refresh token rotation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('deletes consumed token and creates new token in the same transaction', async () => {
    // Capture the transaction callback and execute it with a tx spy
    const txSpy = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue({
          token: 'old-token',
          expiresAt: new Date(Date.now() + 86400000),  // not expired
        }),
        delete: vi.fn().mockResolvedValue({}),
        create: vi.fn().mockResolvedValue({ token: 'new-token' }),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ role: 'DEVELOPER', isSuperAdmin: false }),
      },
    }
    prisma.$transaction.mockImplementation(async (fn) => fn(txSpy))
    jwt.verify.mockReturnValue({ sub: 'user-123', role: 'user' })

    const { refresh } = await import('../src/modules/auth/auth.service.js')
    const result = await refresh({ refreshToken: 'old-token' })

    // Verify delete called with the consumed (old) token
    expect(txSpy.refreshToken.delete).toHaveBeenCalledWith({
      where: { token: 'old-token' },
    })

    // Verify create called with a new token value
    expect(txSpy.refreshToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-123',
        }),
      })
    )

    // Verify response includes both accessToken and refreshToken
    expect(result).toHaveProperty('accessToken')
    expect(result).toHaveProperty('refreshToken')
    expect(typeof result.accessToken).toBe('string')
    expect(typeof result.refreshToken).toBe('string')
  })

  it('throws 401 when the stored token is not found (consumed token replay)', async () => {
    const txSpy = {
      refreshToken: {
        findUnique: vi.fn().mockResolvedValue(null),  // token not in DB — already consumed
        delete: vi.fn(),
        create: vi.fn(),
      },
    }
    prisma.$transaction.mockImplementation(async (fn) => {
      try { return await fn(txSpy) } catch (err) { throw err }
    })
    jwt.verify.mockReturnValue({ sub: 'user-123', role: 'user' })

    const { refresh } = await import('../src/modules/auth/auth.service.js')

    await expect(refresh({ refreshToken: 'already-consumed-token' })).rejects.toMatchObject({
      status: 401,
    })

    // delete must NOT have been called — token was not found
    expect(txSpy.refreshToken.delete).not.toHaveBeenCalled()
  })

  it('throws 401 when jwt.verify rejects (invalid or expired JWT signature)', async () => {
    jwt.verify.mockImplementation(() => { throw new Error('jwt expired') })

    const { refresh } = await import('../src/modules/auth/auth.service.js')

    await expect(refresh({ refreshToken: 'bad-token' })).rejects.toMatchObject({
      status: 401,
    })
  })
})
