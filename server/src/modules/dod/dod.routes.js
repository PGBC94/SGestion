import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as dodController from './dod.controller.js'

const router = Router()

router.use(authenticate)

// ─── Template routes ──────────────────────────────────────────────────────────
router.get('/projects/:projectId/dod', dodController.getTemplate)
router.post('/projects/:projectId/dod/items', dodController.createItem)
router.patch('/projects/:projectId/dod/reorder', dodController.reorderItems)
router.patch('/dod/items/:itemId', dodController.updateItem)
router.delete('/dod/items/:itemId', dodController.deleteItem)

// ─── Task-scoped completion routes ────────────────────────────────────────────
router.get('/tasks/:taskId/dod', dodController.getDodForTask)
router.patch('/tasks/:taskId/dod/:dodItemId', dodController.toggleCompletion)

export default router
