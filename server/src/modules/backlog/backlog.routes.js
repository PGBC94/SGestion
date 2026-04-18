import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as backlogController from './backlog.controller.js'

const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/backlog', backlogController.getBacklog)
router.patch('/projects/:projectId/backlog/reorder', backlogController.reorderBacklog)
router.patch('/projects/:projectId/backlog/:taskId/move-to-sprint', backlogController.moveToSprint)

export default router
