import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'

export async function getLabels(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  return prisma.label.findMany({ where: { projectId }, orderBy: { name: 'asc' } })
}

export async function createLabel(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
  return prisma.label.create({ data: { ...data, projectId } })
}

export async function updateLabel(labelId, userId, data) {
  const label = await prisma.label.findUnique({ where: { id: labelId } })
  if (!label) {
    const err = new Error('Label no encontrada.')
    err.status = 404
    throw err
  }
  const project = await prisma.project.findUnique({ where: { id: label.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(label.projectId, userId)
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
  const project = await prisma.project.findUnique({ where: { id: label.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(label.projectId, userId)
  requireOwnerOrAdmin(member)
  await prisma.label.delete({ where: { id: labelId } })
}
