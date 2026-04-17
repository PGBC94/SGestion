import { z } from 'zod'
import * as authService from './auth.service.js'

const registerSchema = z.object({
  email: z.string().email('Email inválido.'),
  password: z.string().min(8, 'Password debe tener al menos 8 caracteres.'),
  name: z.string().min(1, 'Nombre requerido.').max(100),
  role: z.enum(['ADMIN', 'MANAGER', 'DEVELOPER', 'QA']).optional(),
})

const loginSchema = z.object({
  email: z.string().email('Email inválido.'),
  password: z.string().min(1, 'Password requerido.'),
})

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken requerido.'),
})

const logoutSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken requerido.'),
})

function validate(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) {
    const err = new Error('Datos de entrada inválidos.')
    err.status = 422
    err.details = result.error.flatten().fieldErrors
    throw err
  }
  return result.data
}

export async function register(req, res, next) {
  try {
    const data = validate(registerSchema, req.body)
    const result = await authService.register(data)
    res.status(201).json(result)
  } catch (err) {
    next(err)
  }
}

export async function login(req, res, next) {
  try {
    const data = validate(loginSchema, req.body)
    const result = await authService.login(data)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function refreshToken(req, res, next) {
  try {
    const data = validate(refreshSchema, req.body)
    const result = await authService.refresh(data)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function logout(req, res, next) {
  try {
    const data = validate(logoutSchema, req.body)
    await authService.logout(data)
    res.json({ message: 'Sesión cerrada.' })
  } catch (err) {
    next(err)
  }
}

export async function me(req, res, next) {
  try {
    const user = await authService.getMe(req.user.sub)
    res.json({ user })
  } catch (err) {
    next(err)
  }
}
