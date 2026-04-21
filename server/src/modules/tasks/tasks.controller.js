import { z } from 'zod'
import * as tasksService from './tasks.service.js'

const createTaskSchema = z.object({
  title: z.string().min(1, 'El título es requerido.').max(255),
  description: z.string().optional(),
  status: z.enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional(),
  type: z.enum(['FEATURE', 'BUG', 'TASK', 'IMPROVEMENT']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  assigneeId: z.string().optional(),
  estimatedHours: z.number().positive().optional(),
  storyPoints: z.number().int().min(0).max(200).optional(),
  dueDate: z.string().datetime().optional(),
})

const updateTaskSchema = createTaskSchema.partial()

const statusSchema = z.object({
  status: z.enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']),
})

const reorderSchema = z.array(
  z.object({
    id: z.string(),
    order: z.number().int().min(0),
    status: z.enum(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional(),
  })
)

const labelSchema = z.object({
  labelId: z.string(),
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

export async function getTasks(req, res, next) {
  try {
    const tasks = await tasksService.getTasks(req.params.projectId, req.user.sub, req.query)
    res.json(tasks)
  } catch (err) {
    next(err)
  }
}

export async function createTask(req, res, next) {
  try {
    const data = validate(createTaskSchema, req.body)
    const task = await tasksService.createTask(req.params.projectId, req.user.sub, data)
    res.status(201).json(task)
  } catch (err) {
    next(err)
  }
}

export async function getTask(req, res, next) {
  try {
    const task = await tasksService.getTask(req.params.id, req.user.sub)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function updateTask(req, res, next) {
  try {
    const data = validate(updateTaskSchema, req.body)
    const task = await tasksService.updateTask(req.params.id, req.user.sub, data)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function deleteTask(req, res, next) {
  try {
    await tasksService.deleteTask(req.params.id, req.user.sub)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}

export async function updateStatus(req, res, next) {
  try {
    const { status } = validate(statusSchema, req.body)
    const task = await tasksService.updateStatus(req.params.id, req.user.sub, status)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function reorderTasks(req, res, next) {
  try {
    const updates = validate(reorderSchema, req.body)
    const result = await tasksService.reorderTasks(req.user.sub, updates)
    res.json(result)
  } catch (err) {
    next(err)
  }
}

export async function addLabel(req, res, next) {
  try {
    const { labelId } = validate(labelSchema, req.body)
    const task = await tasksService.addLabel(req.params.id, req.user.sub, labelId)
    res.json(task)
  } catch (err) {
    next(err)
  }
}

export async function removeLabel(req, res, next) {
  try {
    await tasksService.removeLabel(req.params.id, req.user.sub, req.params.labelId)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
