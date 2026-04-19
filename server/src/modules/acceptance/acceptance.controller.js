import { z } from 'zod'
import * as acceptanceService from './acceptance.service.js'

const createAcSchema = z.object({
  description: z.string().min(1, 'La descripción es requerida.').max(1000),
})

const updateAcSchema = z.object({
  passed: z.boolean().optional(),
  description: z.string().min(1).max(1000).optional(),
})

const rejectSchema = z.object({
  reason: z.string().min(1, 'Se requiere una razón para rechazar.').max(2000),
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

export async function getAcceptanceCriteria(req, res, next) {
  try {
    const items = await acceptanceService.getAcceptanceCriteria(req.params.taskId, req.user.sub)
    res.json(items)
  } catch (err) {
    next(err)
  }
}

export async function createItem(req, res, next) {
  try {
    const data = validate(createAcSchema, req.body)
    const item = await acceptanceService.createItem(req.params.taskId, req.user.sub, data)
    res.status(201).json(item)
  } catch (err) {
    next(err)
  }
}

export async function updateItem(req, res, next) {
  try {
    const data = validate(updateAcSchema, req.body)
    const item = await acceptanceService.updateItem(req.params.itemId, req.user.sub, data)
    res.json(item)
  } catch (err) {
    next(err)
  }
}

export async function deleteItem(req, res, next) {
  try {
    await acceptanceService.deleteItem(req.params.itemId, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function submitForReview(req, res, next) {
  try {
    const task = await acceptanceService.submitForReview(req.params.taskId, req.user.sub)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function approveReview(req, res, next) {
  try {
    const task = await acceptanceService.approveReview(req.params.taskId, req.user.sub)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function rejectReview(req, res, next) {
  try {
    const data = validate(rejectSchema, req.body)
    const task = await acceptanceService.rejectReview(req.params.taskId, req.user.sub, data.reason)
    res.json(task)
  } catch (err) {
    next(err)
  }
}
