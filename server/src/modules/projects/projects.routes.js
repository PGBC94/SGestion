import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as projectsController from './projects.controller.js'

const router = Router()

router.use(authenticate)

router.post('/', projectsController.createProject)
router.get('/', projectsController.getProjects)
router.get('/:id', projectsController.getProjectById)
router.patch('/:id', projectsController.updateProject)
router.delete('/:id', projectsController.deleteProject)
router.post('/:id/members', projectsController.addMember)
router.delete('/:id/members/:userId', projectsController.removeMember)
router.patch('/:id/members/:memberId/scrum-role', projectsController.updateScrumRole)

export default router
