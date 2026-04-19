import { z } from 'zod'
import * as dodService from './dod.service.js'

const createDodItemSchema = z.object({
  text: z.string().min(1, 'El texto es requerido.').max(500),
})

const updateDodItemSchema = z.object({
  text: z.string().min(1).max(500),
})

const toggleCompletionSchema = z.object({
  completed: z.boolean(),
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

export async function getTemplate(req, res, next) {
  try {
    const template = await dodService.getTemplate(req.params.projectId, req.user.sub)
    res.json(template)
  } catch (err) {
    next(err)
  }
}

export async function createItem(req, res, next) {
  try {
    const data = validate(createDodItemSchema, req.body)
    const item = await dodService.createItem(req.params.projectId, req.user.sub, data)
    res.status(201).json(item)
  } catch (err) {
    next(err)
  }
}

export async function updateItem(req, res, next) {
  try {
    const data = validate(updateDodItemSchema, req.body)
    const item = await dodService.updateItem(req.params.itemId, req.user.sub, data)
    res.json(item)
  } catch (err) {
    next(err)
  }
}

export async function deleteItem(req, res, next) {
  try {
    await dodService.deleteItem(req.params.itemId, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function reorderItems(req, res, next) {
  try {
    const updates = validate(reorderSchema, req.body)
    const template = await dodService.reorderItems(req.params.projectId, req.user.sub, updates)
    res.json(template)
  } catch (err) {
    next(err)
  }
}

export async function getDodForTask(req, res, next) {
  try {
    const items = await dodService.getDodForTask(req.params.taskId, req.user.sub)
    res.json(items)
  } catch (err) {
    next(err)
  }
}

export async function toggleCompletion(req, res, next) {
  try {
    const data = validate(toggleCompletionSchema, req.body)
    const record = await dodService.toggleCompletion(
      req.params.taskId,
      req.params.dodItemId,
      req.user.sub,
      data
    )
    res.json(record)
  } catch (err) {
    next(err)
  }
}
