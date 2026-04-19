import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireProductOwner,
  requireSameCompany,
} from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'

async function getTaskAndValidateMember(taskId, userId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { sprint: { select: { status: true } } },
  })
  if (!task) {
    const err = new Error('Tarea no encontrada.')
    err.status = 404
    throw err
  }
  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  return { task, member }
}

export async function getAcceptanceCriteria(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  return prisma.acceptanceCriteria.findMany({
    where: { taskId },
    orderBy: { order: 'asc' },
  })
}

export async function createItem(taskId, userId, { description }) {
  const { member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)
  const count = await prisma.acceptanceCriteria.count({ where: { taskId } })
  return prisma.acceptanceCriteria.create({
    data: { taskId, description, order: count, passed: false },
  })
}

export async function updateItem(itemId, userId, data) {
  const item = await prisma.acceptanceCriteria.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Criterio de aceptación no encontrado.')
    err.status = 404
    throw err
  }
  const { member } = await getTaskAndValidateMember(item.taskId, userId)
  if (data.passed !== undefined) {
    requireProductOwner(member)
  } else {
    requireNotViewer(member)
  }
  return prisma.acceptanceCriteria.update({ where: { id: itemId }, data })
}

export async function deleteItem(itemId, userId) {
  const item = await prisma.acceptanceCriteria.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Criterio de aceptación no encontrado.')
    err.status = 404
    throw err
  }
  const { member } = await getTaskAndValidateMember(item.taskId, userId)
  requireNotViewer(member)
  await prisma.acceptanceCriteria.delete({ where: { id: itemId } })
}

export async function submitForReview(taskId, userId) {
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  if (member.scrumRole !== 'DEVELOPER') {
    const err = new Error('Solo los desarrolladores pueden enviar tareas a revisión.')
    err.status = 403
    throw err
  }
  if (!task.sprintId || !task.sprint || task.sprint.status !== 'ACTIVE') {
    const err = new Error('La tarea debe estar en un sprint activo para enviarse a revisión.')
    err.status = 422
    throw err
  }
  if (task.status !== 'IN_PROGRESS') {
    const err = new Error('Solo se pueden enviar a revisión tareas en progreso.')
    err.status = 409
    throw err
  }
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: { status: 'IN_REVIEW', rejectionReason: null },
  })
  emitToProject(task.projectId, 'review:submitted', { taskId })
  return updated
}

export async function approveReview(taskId, userId) {
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  requireProductOwner(member)
  if (task.status !== 'IN_REVIEW') {
    const err = new Error('Solo se pueden aprobar tareas en revisión.')
    err.status = 409
    throw err
  }
  const updateData = { status: 'IN_PROGRESS', rejectionReason: null }
  if (!task.firstReviewPassedAt) {
    updateData.firstReviewPassedAt = new Date()
  }
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: updateData,
  })
  emitToProject(task.projectId, 'acceptance:updated', { taskId })
  return updated
}

export async function rejectReview(taskId, userId, reason) {
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  requireProductOwner(member)
  if (task.status !== 'IN_REVIEW') {
    const err = new Error('Solo se pueden rechazar tareas en revisión.')
    err.status = 409
    throw err
  }
  if (!reason?.trim()) {
    const err = new Error('Se requiere una razón para rechazar la revisión.')
    err.status = 422
    throw err
  }
  const updated = await prisma.task.update({
    where: { id: taskId },
    data: { status: 'IN_PROGRESS', rejectionReason: reason.trim() },
  })
  emitToProject(task.projectId, 'acceptance:updated', { taskId })
  return updated
}
