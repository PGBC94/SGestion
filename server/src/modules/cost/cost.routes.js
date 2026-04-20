import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as costController from './cost.controller.js'

const router = Router()
router.use(authenticate)

router.get('/projects/:projectId/cost', costController.getCostBreakdown)

export default router
