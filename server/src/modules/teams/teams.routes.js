import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as teamsController from './teams.controller.js'

const router = Router()
router.use(authenticate)

router.post('/', teamsController.createTeam)
router.get('/', teamsController.getTeams)
router.get('/:teamId', teamsController.getTeam)
router.patch('/:teamId', teamsController.updateTeam)
router.delete('/:teamId', teamsController.deleteTeam)
router.post('/:teamId/members', teamsController.addTeamMember)
router.delete('/:teamId/members/:userId', teamsController.removeTeamMember)
router.post('/:teamId/projects', teamsController.assignToProject)

export default router
