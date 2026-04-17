import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as tasksController from './tasks.controller.js'

const router = Router()

router.use(authenticate)

// Project-scoped task routes
router.get('/projects/:projectId/tasks', tasksController.getTasks)
router.post('/projects/:projectId/tasks', tasksController.createTask)

// Reorder must come before /:id to avoid param collision
router.patch('/tasks/reorder', tasksController.reorderTasks)

// Individual task routes
router.get('/tasks/:id', tasksController.getTask)
router.patch('/tasks/:id', tasksController.updateTask)
router.delete('/tasks/:id', tasksController.deleteTask)
router.patch('/tasks/:id/status', tasksController.updateStatus)

// Label routes
router.post('/tasks/:id/labels', tasksController.addLabel)
router.delete('/tasks/:id/labels/:labelId', tasksController.removeLabel)

export default router
