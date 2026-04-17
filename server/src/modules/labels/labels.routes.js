import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as labelsController from './labels.controller.js'

const router = Router()

router.use(authenticate)

router.get('/projects/:projectId/labels', labelsController.getLabels)
router.post('/projects/:projectId/labels', labelsController.createLabel)
router.patch('/labels/:id', labelsController.updateLabel)
router.delete('/labels/:id', labelsController.deleteLabel)

export default router
