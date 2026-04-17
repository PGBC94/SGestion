import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as checklistsController from './checklists.controller.js'

const router = Router()

router.use(authenticate)

router.get('/tasks/:taskId/checklist', checklistsController.getChecklist)
router.post('/tasks/:taskId/checklist', checklistsController.createItem)
router.patch('/tasks/:taskId/checklist/reorder', checklistsController.reorderItems)
router.patch('/checklist/:itemId', checklistsController.updateItem)
router.delete('/checklist/:itemId', checklistsController.deleteItem)

export default router
