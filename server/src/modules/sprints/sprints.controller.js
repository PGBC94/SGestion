import { z } from 'zod'
import * as sprintsService from './sprints.service.js'

const createSprintSchema = z.object({
  name: z.string().min(1).max(255),
  goal: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
})

const updateSprintSchema = createSprintSchema.partial()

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

export async function getSprints(req, res, next) {
  try {
    const result = await sprintsService.getSprints(req.params.projectId, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function createSprint(req, res, next) {
  try {
    const data = validate(createSprintSchema, req.body)
    const result = await sprintsService.createSprint(req.params.projectId, req.user.sub, data)
    res.status(201).json(result)
  } catch (err) {
    next(err)
  }
}

export async function getSprint(req, res, next) {
  try {
    const result = await sprintsService.getSprint(req.params.id, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function updateSprint(req, res, next) {
  try {
    const data = validate(updateSprintSchema, req.body)
    const result = await sprintsService.updateSprint(req.params.id, req.user.sub, data)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function startSprint(req, res, next) {
  try {
    const result = await sprintsService.startSprint(req.params.id, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function completeSprint(req, res, next) {
  try {
    const result = await sprintsService.completeSprint(req.params.id, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function deleteSprint(req, res, next) {
  try {
    await sprintsService.deleteSprint(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
