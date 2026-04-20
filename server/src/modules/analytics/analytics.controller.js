import { z } from 'zod'
import * as analyticsService from './analytics.service.js'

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

const getAnalyticsQuerySchema = z.object({
  sprintId: z.string().cuid().optional(),
})

const getCumulativeQuerySchema = z.object({
  userId: z.string().cuid().optional(),
})

export async function getSprintAnalytics(req, res, next) {
  try {
    const query = validate(getAnalyticsQuerySchema, req.query)
    const result = await analyticsService.getSprintAnalytics(
      req.params.projectId,
      query.sprintId ?? null,
      req.user.sub
    )
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function getCumulativeAnalytics(req, res, next) {
  try {
    const query = validate(getCumulativeQuerySchema, req.query)
    const result = await analyticsService.getCumulativeAnalytics(
      req.params.projectId,
      query.userId ?? req.user.sub,
      req.user.sub
    )
    res.json(result)
  } catch (err) {
    next(err)
  }
}
