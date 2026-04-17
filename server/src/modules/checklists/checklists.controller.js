import { z } from 'zod'
import * as checklistsService from './checklists.service.js'

const createItemSchema = z.object({
  text: z.string().min(1, 'El texto es requerido.').max(500),
})

const updateItemSchema = z.object({
  text: z.string().min(1).max(500).optional(),
  completed: z.boolean().optional(),
})

const reorderSchema = z.array(
  z.object({
    id: z.string(),
    order: z.number().int().min(0),
  })
)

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

export async function getChecklist(req, res, next) {
  try {
    const items = await checklistsService.getChecklist(req.params.taskId, req.user.sub)
    res.json(items)
  } catch (err) {
    next(err)
  }
}

export async function createItem(req, res, next) {
  try {
    const data = validate(createItemSchema, req.body)
    const item = await checklistsService.createItem(req.params.taskId, req.user.sub, data)
    res.status(201).json(item)
  } catch (err) {
    next(err)
  }
}

export async function updateItem(req, res, next) {
  try {
    const data = validate(updateItemSchema, req.body)
    const item = await checklistsService.updateItem(req.params.itemId, req.user.sub, data)
    res.json(item)
  } catch (err) {
    next(err)
  }
}

export async function deleteItem(req, res, next) {
  try {
    await checklistsService.deleteItem(req.params.itemId, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function reorderItems(req, res, next) {
  try {
    const updates = validate(reorderSchema, req.body)
    const items = await checklistsService.reorderItems(req.params.taskId, req.user.sub, updates)
    res.json(items)
  } catch (err) {
    next(err)
  }
}
