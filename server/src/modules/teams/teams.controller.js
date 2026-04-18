import { z } from 'zod'
import * as teamsService from './teams.service.js'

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

const createTeamSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido.').max(100),
  companyId: z.string(),
})
const updateTeamSchema = z.object({ name: z.string().min(1).max(100) }).partial()
const addTeamMemberSchema = z.object({ userId: z.string() })
const assignToProjectSchema = z.object({ projectId: z.string() })

export async function createTeam(req, res, next) {
  try {
    const data = validate(createTeamSchema, req.body)
    const team = await teamsService.createTeam(req.user.sub, data)
    res.status(201).json(team)
  } catch (err) { next(err) }
}

export async function getTeams(req, res, next) {
  try {
    const teams = await teamsService.getTeams(req.query.companyId, req.user.sub)
    res.json(teams)
  } catch (err) { next(err) }
}

export async function getTeam(req, res, next) {
  try {
    const team = await teamsService.getTeam(req.params.teamId, req.user.sub)
    res.json(team)
  } catch (err) { next(err) }
}

export async function updateTeam(req, res, next) {
  try {
    const data = validate(updateTeamSchema, req.body)
    const team = await teamsService.updateTeam(req.params.teamId, req.user.sub, data)
    res.json(team)
  } catch (err) { next(err) }
}

export async function deleteTeam(req, res, next) {
  try {
    await teamsService.deleteTeam(req.params.teamId, req.user.sub)
    res.status(204).send()
  } catch (err) { next(err) }
}

export async function addTeamMember(req, res, next) {
  try {
    const data = validate(addTeamMemberSchema, req.body)
    const member = await teamsService.addTeamMember(req.params.teamId, req.user.sub, data.userId)
    res.status(201).json(member)
  } catch (err) { next(err) }
}

export async function removeTeamMember(req, res, next) {
  try {
    await teamsService.removeTeamMember(req.params.teamId, req.user.sub, req.params.userId)
    res.status(204).send()
  } catch (err) { next(err) }
}

export async function assignToProject(req, res, next) {
  try {
    const data = validate(assignToProjectSchema, req.body)
    const result = await teamsService.assignToProject(req.params.teamId, req.user.sub, data.projectId)
    res.status(201).json(result)
  } catch (err) { next(err) }
}
