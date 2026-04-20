import { Router } from 'express'
import { authenticate } from '../../middlewares/auth.middleware.js'
import * as companiesController from './companies.controller.js'

const router = Router()
router.use(authenticate)

router.post('/', companiesController.createCompany)
router.get('/', companiesController.getUserCompanies)
router.get('/:companyId', companiesController.getCompany)
router.patch('/:companyId', companiesController.updateCompany)
router.delete('/:companyId', companiesController.deleteCompany)
router.post('/:companyId/members', companiesController.inviteMember)
router.delete('/:companyId/members/:userId', companiesController.removeMember)
router.patch('/:companyId/members/:userId/rate', companiesController.updateMemberRate)
router.get('/:companyId/members', companiesController.listMembers)
router.get('/:companyId/projects', companiesController.listProjects)

export default router
