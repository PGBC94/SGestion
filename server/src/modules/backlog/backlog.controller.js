import { z } from 'zod'
import * as backlogService from './backlog.service.js'

const reorderSchema = z.array(
  z.object({
    id: z.string(),
    order: z.number().int().min(0),
  })
)

const moveToSprintSchema = z.object({
  sprintId: z.string().min(1),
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

export async function getBacklog(req, res, next) {
  try {
    const result = await backlogService.getBacklog(req.params.projectId, req.user.sub)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function reorderBacklog(req, res, next) {
  try {
    const data = validate(reorderSchema, req.body)
    const result = await backlogService.reorderBacklog(req.params.projectId, req.user.sub, data)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function moveToSprint(req, res, next) {
  try {
    const { sprintId } = validate(moveToSprintSchema, req.body)
    const result = await backlogService.moveToSprint(
      req.params.projectId,
      req.params.taskId,
      req.user.sub,
      sprintId
    )
    res.json(result)
  } catch (err) {
    next(err)
  }
}
