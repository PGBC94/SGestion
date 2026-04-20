import { z } from 'zod'
import * as costService from './cost.service.js'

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

const getCostQuerySchema = z.object({
  sprintId: z.string().cuid().optional(),
})

export async function getCostBreakdown(req, res, next) {
  try {
    const query = validate(getCostQuerySchema, req.query)
    const result = await costService.getCostBreakdown(
      req.params.projectId,
      query.sprintId ?? null,
      req.user.sub
    )
    res.json(result)
  } catch (err) {
    next(err)
  }
}
