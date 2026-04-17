import { z } from 'zod'
import * as bugsService from './bugs.service.js'

const createBugSchema = z.object({
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  stepsToReproduce: z.string().optional(),
  expectedBehavior: z.string().optional(),
  actualBehavior: z.string().optional(),
  fixDescription: z.string().optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'FIXED', 'CLOSED']).optional(),
})

const updateBugSchema = createBugSchema.partial()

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

export async function getBug(req, res, next) {
  try {
    const bug = await bugsService.getBug(req.params.taskId, req.user.sub)
    res.json(bug)
  } catch (err) {
    next(err)
  }
}

export async function createBug(req, res, next) {
  try {
    const data = validate(createBugSchema, req.body)
    const bug = await bugsService.createBug(req.params.taskId, req.user.sub, data)
    res.status(201).json(bug)
  } catch (err) {
    next(err)
  }
}

export async function updateBug(req, res, next) {
  try {
    const data = validate(updateBugSchema, req.body)
    const bug = await bugsService.updateBug(req.params.id, req.user.sub, data)
    res.json(bug)
  } catch (err) {
    next(err)
  }
}

export async function deleteBug(req, res, next) {
  try {
    await bugsService.deleteBug(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
