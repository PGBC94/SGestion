import { prisma } from '../../lib/prisma.js'
import {
  getCompanyMember,
  requireCompanyMember,
  requireCompanyAdmin,
} from '../../lib/permissions.js'

export async function createTeam(userId, { name, companyId }) {
  const caller = await getCompanyMember(companyId, userId)
  requireCompanyAdmin(caller)
  return prisma.team.create({ data: { name, companyId } })
}

export async function getTeams(companyId, userId) {
  const caller = await getCompanyMember(companyId, userId)
  requireCompanyMember(caller)
  return prisma.team.findMany({ where: { companyId }, include: { members: true } })
}

export async function getTeam(teamId, userId) {
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, userId)
  requireCompanyMember(caller)
  return team
}

export async function updateTeam(teamId, userId, data) {
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, userId)
  requireCompanyAdmin(caller)
  return prisma.team.update({ where: { id: teamId }, data })
}

export async function deleteTeam(teamId, userId) {
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, userId)
  requireCompanyAdmin(caller)
  await prisma.team.delete({ where: { id: teamId } })
}

export async function addTeamMember(teamId, callerId, targetUserId) {
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, callerId)
  requireCompanyAdmin(caller)
  // Verify target user is a company member
  const targetMember = await getCompanyMember(team.companyId, targetUserId)
  if (!targetMember) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 400
    throw err
  }
  try {
    return await prisma.teamMember.create({ data: { teamId, userId: targetUserId } })
  } catch (e) {
    if (e.code === 'P2002') {
      const err = new Error('El usuario ya es miembro de este equipo.')
      err.status = 409
      throw err
    }
    throw e
  }
}

export async function removeTeamMember(teamId, callerId, targetUserId) {
  const team = await prisma.team.findUnique({ where: { id: teamId } })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, callerId)
  requireCompanyAdmin(caller)
  await prisma.teamMember.delete({ where: { teamId_userId: { teamId, userId: targetUserId } } })
}

export async function assignToProject(teamId, callerId, projectId) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { members: true },
  })
  if (!team) { const err = new Error('Equipo no encontrado.'); err.status = 404; throw err }
  const caller = await getCompanyMember(team.companyId, callerId)
  requireCompanyAdmin(caller)

  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  if (project.companyId !== team.companyId) {
    const err = new Error('El proyecto no pertenece a esta empresa.')
    err.status = 403
    throw err
  }

  return prisma.$transaction(async (tx) => {
    // Create team-project association
    await tx.teamProject.create({ data: { teamId, projectId } })

    // Auto-create ProjectMember rows for all team members (role: MEMBER, skip if already exists)
    await Promise.all(
      team.members.map((tm) =>
        tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId: tm.userId } },
          create: { projectId, userId: tm.userId, role: 'MEMBER' },
          update: {},  // no-op if already a member — preserve existing role
        })
      )
    )

    return tx.teamProject.findUnique({ where: { teamId_projectId: { teamId, projectId } } })
  })
}
