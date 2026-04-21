import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { prisma } from '../../lib/prisma.js'
import { env } from '../../config/env.js'

const SALT_ROUNDS = 12

function generateAccessToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN })
}

function generateRefreshToken(payload) {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  })
}

function refreshTokenExpiresAt() {
  const raw = env.JWT_REFRESH_EXPIRES_IN  // e.g. "7d", "2h", "30m"
  const match = /^(\d+)([smhd])$/.exec(raw)
  if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)  // fallback: 7 days
  const n = parseInt(match[1], 10)
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]]
  return new Date(Date.now() + n * unit)
}

function sanitizeUser(user) {
  const { password, ...rest } = user
  return rest
}

export async function register({ email, password, name }) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    const err = new Error('Email ya registrado.')
    err.status = 409
    throw err
  }

  const hashed = await bcrypt.hash(password, SALT_ROUNDS)

  const user = await prisma.user.create({
    data: { email, password: hashed, name },
  })

  const tokenPayload = { sub: user.id, role: user.role, isSuperAdmin: user.isSuperAdmin }
  const accessToken = generateAccessToken(tokenPayload)
  const refreshToken = generateRefreshToken(tokenPayload)

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: refreshTokenExpiresAt(),
    },
  })

  return { user: sanitizeUser(user), accessToken, refreshToken }
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !user.isActive) {
    const err = new Error('Credenciales inválidas.')
    err.status = 401
    throw err
  }

  const valid = await bcrypt.compare(password, user.password)
  if (!valid) {
    const err = new Error('Credenciales inválidas.')
    err.status = 401
    throw err
  }

  const tokenPayload = { sub: user.id, role: user.role, isSuperAdmin: user.isSuperAdmin }
  const accessToken = generateAccessToken(tokenPayload)
  const refreshToken = generateRefreshToken(tokenPayload)

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: refreshTokenExpiresAt(),
    },
  })

  return { user: sanitizeUser(user), accessToken, refreshToken }
}

export async function refresh({ refreshToken }) {
  // Step 1: verify JWT signature first (cheap, no DB hit)
  let payload
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET)
  } catch {
    const err = new Error('Refresh token inválido o expirado.')
    err.status = 401
    throw err
  }

  // Step 2: atomic DB operation — delete consumed token + issue new pair
  const result = await prisma.$transaction(async (tx) => {
    const stored = await tx.refreshToken.findUnique({
      where: { token: refreshToken },
    })
    if (!stored || stored.expiresAt < new Date()) {
      const err = new Error('Refresh token inválido o expirado.')
      err.status = 401
      throw err
    }

    // Delete consumed token — replaying this token now returns 401
    await tx.refreshToken.delete({ where: { token: refreshToken } })

    const freshUser = await tx.user.findUnique({
      where: { id: payload.sub },
      select: { role: true, isSuperAdmin: true },
    })
    const tokenPayload = {
      sub: payload.sub,
      role: freshUser?.role ?? payload.role,
      isSuperAdmin: freshUser?.isSuperAdmin ?? false,
    }
    const newAccessToken = generateAccessToken(tokenPayload)
    const newRefreshToken = generateRefreshToken(tokenPayload)

    await tx.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: payload.sub,
        expiresAt: refreshTokenExpiresAt(),
      },
    })

    return { accessToken: newAccessToken, refreshToken: newRefreshToken }
  })

  return result
}

export async function logout({ refreshToken }) {
  await prisma.refreshToken.deleteMany({ where: { token: refreshToken } })
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.isActive) {
    const err = new Error('Usuario no encontrado.')
    err.status = 404
    throw err
  }
  return sanitizeUser(user)
}
