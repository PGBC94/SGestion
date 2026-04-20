import { z } from 'zod'
import * as companiesService from './companies.service.js'

function validate(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) {
    const err = new Error('Datos de entrada inválidos.')
    err.status = 422
    err.details = result.error.flatten().fieldErrors
    throw err
  }
  return result.data
}

const createCompanySchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(100, 'Máximo 100 caracteres.'),
})
const updateCompanySchema = createCompanySchema.partial()
const inviteMemberSchema = z.object({
  email: z.string().email('Email inválido.'),
  role: z.enum(['ADMIN', 'MEMBER'], { message: 'Rol inválido.' }),
})
const updateMemberRateSchema = z.object({
  hourlyRate: z.number().min(0).max(99999).nullable().optional(),
  currency: z.string().length(3).optional(),
})

export async function createCompany(req, res, next) {
  try {
    const data = validate(createCompanySchema, req.body)
    const company = await companiesService.createCompany(req.user.sub, data)
    res.status(201).json(company)
  } catch (err) { next(err) }
}

export async function getUserCompanies(req, res, next) {
  try {
    const companies = await companiesService.getUserCompanies(req.user.sub)
    res.json(companies)
  } catch (err) { next(err) }
}

export async function getCompany(req, res, next) {
  try {
    const company = await companiesService.getCompany(req.params.companyId, req.user.sub)
    res.json(company)
  } catch (err) { next(err) }
}

export async function updateCompany(req, res, next) {
  try {
    const data = validate(updateCompanySchema, req.body)
    const company = await companiesService.updateCompany(req.params.companyId, req.user.sub, data)
    res.json(company)
  } catch (err) { next(err) }
}

export async function deleteCompany(req, res, next) {
  try {
    await companiesService.deleteCompany(req.params.companyId, req.user.sub)
    res.status(204).send()
  } catch (err) { next(err) }
}

export async function inviteMember(req, res, next) {
  try {
    const data = validate(inviteMemberSchema, req.body)
    const member = await companiesService.inviteMember(req.params.companyId, req.user.sub, data)
    res.status(201).json(member)
  } catch (err) { next(err) }
}

export async function removeMember(req, res, next) {
  try {
    await companiesService.removeMember(req.params.companyId, req.user.sub, req.params.userId)
    res.status(204).send()
  } catch (err) { next(err) }
}

export async function listMembers(req, res, next) {
  try {
    const members = await companiesService.listMembers(req.params.companyId, req.user.sub)
    res.json(members)
  } catch (err) { next(err) }
}

export async function listProjects(req, res, next) {
  try {
    const projects = await companiesService.listProjects(req.params.companyId, req.user.sub)
    res.json(projects)
  } catch (err) { next(err) }
}

export async function updateMemberRate(req, res, next) {
  try {
    const data = validate(updateMemberRateSchema, req.body)
    const member = await companiesService.updateMemberRate(
      req.params.companyId,
      req.user.sub,
      req.params.userId,
      data
    )
    res.json(member)
  } catch (err) { next(err) }
}
