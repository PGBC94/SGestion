import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as sprintsController from './sprints.controller.js'

const router = Router()

router.use(authenticate)

router.get('/projects/:projectId/sprints', sprintsController.getSprints)
router.post('/projects/:projectId/sprints', sprintsController.createSprint)
router.get('/sprints/:id', sprintsController.getSprint)
router.patch('/sprints/:id', sprintsController.updateSprint)
router.post('/sprints/:id/start', sprintsController.startSprint)
router.post('/sprints/:id/complete', sprintsController.completeSprint)
router.delete('/sprints/:id', sprintsController.deleteSprint)

export default router
