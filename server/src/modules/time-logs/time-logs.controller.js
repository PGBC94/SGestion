import { z } from 'zod'
import * as timeLogsService from './time-logs.service.js'

const updateLogSchema = z.object({
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(0).optional(),
  summary: z.string().optional(),
})

const getProjectTimeLogsQuerySchema = z.object({
  dateFrom: z.string().datetime({ offset: true }).optional(),
  dateTo: z.string().datetime({ offset: true }).optional(),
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

export async function getTimeLogs(req, res, next) {
  try {
    const logs = await timeLogsService.getTimeLogs(req.params.taskId, req.user.sub)
    res.json(logs)
  } catch (err) {
    next(err)
  }
}

export async function startTimer(req, res, next) {
  try {
    const log = await timeLogsService.startTimer(req.params.taskId, req.user.sub)
    res.status(201).json(log)
  } catch (err) {
    next(err)
  }
}

export async function stopTimer(req, res, next) {
  try {
    const log = await timeLogsService.stopTimer(req.params.id, req.user.sub)
    res.json(log)
  } catch (err) {
    next(err)
  }
}

export async function updateLog(req, res, next) {
  try {
    const data = validate(updateLogSchema, req.body)
    const log = await timeLogsService.updateLog(req.params.id, req.user.sub, data)
    res.json(log)
  } catch (err) {
    next(err)
  }
}

export async function deleteLog(req, res, next) {
  try {
    await timeLogsService.deleteLog(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function getTotalTime(req, res, next) {
  try {
    const total = await timeLogsService.getTotalTime(req.params.taskId, req.user.sub)
    res.json(total)
  } catch (err) {
    next(err)
  }
}

export async function getProjectTimeLogs(req, res, next) {
  try {
    const { dateFrom, dateTo } = validate(getProjectTimeLogsQuerySchema, req.query)
    const logs = await timeLogsService.getProjectTimeLogs(
      req.params.projectId,
      req.user.sub,
      { dateFrom, dateTo }
    )
    res.json(logs)
  } catch (err) {
    next(err)
  }
}
