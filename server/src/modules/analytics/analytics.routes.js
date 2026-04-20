import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as analyticsController from './analytics.controller.js'

const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/analytics', analyticsController.getSprintAnalytics)
router.get('/projects/:projectId/analytics/cumulative', analyticsController.getCumulativeAnalytics)

export default router
