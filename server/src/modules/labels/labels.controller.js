import { z } from 'zod'
import * as labelsService from './labels.service.js'

const createLabelSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color debe ser hex válido (ej: #6366f1).'),
})

const updateLabelSchema = createLabelSchema.partial()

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

export async function getLabels(req, res, next) {
  try {
    const labels = await labelsService.getLabels(req.params.projectId, req.user.sub)
    res.json(labels)
  } catch (err) {
    next(err)
  }
}

export async function createLabel(req, res, next) {
  try {
    const data = validate(createLabelSchema, req.body)
    const label = await labelsService.createLabel(req.params.projectId, req.user.sub, data)
    res.status(201).json(label)
  } catch (err) {
    next(err)
  }
}

export async function updateLabel(req, res, next) {
  try {
    const data = validate(updateLabelSchema, req.body)
    const label = await labelsService.updateLabel(req.params.id, req.user.sub, data)
    res.json(label)
  } catch (err) {
    next(err)
  }
}

export async function deleteLabel(req, res, next) {
  try {
    await labelsService.deleteLabel(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
