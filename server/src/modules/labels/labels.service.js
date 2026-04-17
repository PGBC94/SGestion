import { prisma } from '../../lib/prisma.js'

async function getMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
}

function requireMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

function requireOwnerOrAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export async function getLabels(projectId, userId) {
  const member = await getMember(projectId, userId)
  requireMember(member)
  return prisma.label.findMany({ where: { projectId }, orderBy: { name: 'asc' } })
}

export async function createLabel(projectId, userId, data) {
  const member = await getMember(projectId, userId)
  requireMember(member)
  return prisma.label.create({ data: { ...data, projectId } })
}

export async function updateLabel(labelId, userId, data) {
  const label = await prisma.label.findUnique({ where: { id: labelId } })
  if (!label) {
    const err = new Error('Label no encontrada.')
    err.status = 404
    throw err
  }
  const member = await getMember(label.projectId, userId)
  requireOwnerOrAdmin(member)
  return prisma.label.update({ where: { id: labelId }, data })
}

export async function deleteLabel(labelId, userId) {
  const label = await prisma.label.findUnique({ where: { id: labelId } })
  if (!label) {
    const err = new Error('Label no encontrada.')
    err.status = 404
    throw err
  }
  const member = await getMember(label.projectId, userId)
  requireOwnerOrAdmin(member)
  await prisma.label.delete({ where: { id: labelId } })
}
