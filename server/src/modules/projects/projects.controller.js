import { z } from 'zod'
import * as projectsService from './projects.service.js'
import { ScrumRole } from '../../lib/enums.js'

const createProjectSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(100, 'Máximo 100 caracteres.'),
  description: z.string().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color debe ser un hex válido (ej: #6366f1).')
    .optional(),
  status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional(),
})

const updateProjectSchema = createProjectSchema.partial()

const addMemberSchema = z.object({
  email: z.string().email('Email inválido.'),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'], { message: 'Rol inválido.' }),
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

export async function createProject(req, res, next) {
  try {
    const data = validate(createProjectSchema, req.body)
    const project = await projectsService.createProject(req.user.sub, data)
    res.status(201).json(project)
  } catch (err) {
    next(err)
  }
}

export async function getProjects(req, res, next) {
  try {
    const projects = await projectsService.getUserProjects(req.user.sub)
    res.json(projects)
  } catch (err) {
    next(err)
  }
}

export async function getProjectById(req, res, next) {
  try {
    const project = await projectsService.getProjectById(req.params.id, req.user.sub)
    res.json(project)
  } catch (err) {
    next(err)
  }
}

export async function updateProject(req, res, next) {
  try {
    const data = validate(updateProjectSchema, req.body)
    const project = await projectsService.updateProject(req.params.id, req.user.sub, data)
    res.json(project)
  } catch (err) {
    next(err)
  }
}

export async function deleteProject(req, res, next) {
  try {
    await projectsService.deleteProject(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function addMember(req, res, next) {
  try {
    const data = validate(addMemberSchema, req.body)
    const member = await projectsService.addMember(req.params.id, req.user.sub, data)
    res.status(201).json(member)
  } catch (err) {
    next(err)
  }
}

export async function removeMember(req, res, next) {
  try {
    await projectsService.removeMember(req.params.id, req.user.sub, req.params.userId)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

const updateScrumRoleSchema = z.object({
  scrumRole: z.enum([
    ScrumRole.SCRUM_MASTER,
    ScrumRole.PRODUCT_OWNER,
    ScrumRole.DEVELOPER,
    ScrumRole.VIEWER,
  ]),
})

export async function updateScrumRole(req, res, next) {
  try {
    const { scrumRole } = validate(updateScrumRoleSchema, req.body)
    const member = await projectsService.updateScrumRole(
      req.params.id,
      req.user.sub,
      req.params.memberId,
      scrumRole
    )
    res.json(member)
  } catch (err) {
    next(err)
  }
}
