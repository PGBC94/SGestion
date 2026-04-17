import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as timeLogsController from './time-logs.controller.js'

const router = Router()

router.use(authenticate)

router.get('/projects/:projectId/time-logs', timeLogsController.getProjectTimeLogs)
router.get('/tasks/:taskId/time-logs', timeLogsController.getTimeLogs)
router.get('/tasks/:taskId/time-logs/total', timeLogsController.getTotalTime)
router.post('/tasks/:taskId/time-logs/start', timeLogsController.startTimer)
router.patch('/time-logs/:id/stop', timeLogsController.stopTimer)
router.patch('/time-logs/:id', timeLogsController.updateLog)
router.delete('/time-logs/:id', timeLogsController.deleteLog)

export default router
