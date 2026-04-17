import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as bugsController from './bugs.controller.js'

const router = Router()

router.use(authenticate)

router.get('/tasks/:taskId/bug', bugsController.getBug)
router.post('/tasks/:taskId/bug', bugsController.createBug)
router.patch('/bugs/:id', bugsController.updateBug)
router.delete('/bugs/:id', bugsController.deleteBug)

export default router
