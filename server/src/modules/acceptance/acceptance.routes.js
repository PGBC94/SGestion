import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as acceptanceController from './acceptance.controller.js'

const router = Router()
router.use(authenticate)

// IMPORTANT: specific routes BEFORE parameterized routes
router.get('/tasks/:taskId/acceptance', acceptanceController.getAcceptanceCriteria)
router.post('/tasks/:taskId/acceptance', acceptanceController.createItem)
router.patch('/acceptance/:itemId', acceptanceController.updateItem)
router.delete('/acceptance/:itemId', acceptanceController.deleteItem)
// Review workflow (task-scoped action routes)
router.post('/tasks/:taskId/review/submit', acceptanceController.submitForReview)
router.post('/tasks/:taskId/review/approve', acceptanceController.approveReview)
router.post('/tasks/:taskId/review/reject', acceptanceController.rejectReview)

export default router
