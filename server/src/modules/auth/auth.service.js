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
  // 7 days from now
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

function sanitizeUser(user) {
  const { password, ...rest } = user
  return rest
}

export async function register({ email, password, name, role }) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    const err = new Error('Email ya registrado.')
    err.status = 409
    throw err
  }

  const hashed = await bcrypt.hash(password, SALT_ROUNDS)

  const user = await prisma.user.create({
    data: { email, password: hashed, name, ...(role && { role }) },
  })

  const tokenPayload = { sub: user.id, role: user.role }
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

  const tokenPayload = { sub: user.id, role: user.role }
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
  let payload
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET)
  } catch {
    const err = new Error('Refresh token inválido o expirado.')
    err.status = 401
    throw err
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
  })

  if (!stored || stored.expiresAt < new Date()) {
    const err = new Error('Refresh token inválido o expirado.')
    err.status = 401
    throw err
  }

  const accessToken = generateAccessToken({ sub: payload.sub, role: payload.role })

  return { accessToken }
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
