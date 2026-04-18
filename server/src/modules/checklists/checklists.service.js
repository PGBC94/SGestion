import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'

async function getTaskAndValidateMember(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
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

export async function getChecklist(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  return prisma.checklistItem.findMany({
    where: { taskId },
    orderBy: { order: 'asc' },
  })
}

export async function createItem(taskId, userId, { text }) {
  const { member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)
  const count = await prisma.checklistItem.count({ where: { taskId } })
  return prisma.checklistItem.create({
    data: { taskId, text, order: count },
  })
}

export async function updateItem(itemId, userId, data) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Item no encontrado.')
    err.status = 404
    throw err
  }
  const { member } = await getTaskAndValidateMember(item.taskId, userId)
  requireNotViewer(member)
  return prisma.checklistItem.update({ where: { id: itemId }, data })
}

export async function deleteItem(itemId, userId) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Item no encontrado.')
    err.status = 404
    throw err
  }
  const { member } = await getTaskAndValidateMember(item.taskId, userId)
  requireNotViewer(member)
  await prisma.checklistItem.delete({ where: { id: itemId } })
}

export async function reorderItems(taskId, userId, updates) {
  const { member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)
  await prisma.$transaction(
    updates.map((u) =>
      prisma.checklistItem.update({
        where: { id: u.id },
        data: { order: u.order },
      })
    )
  )
  return prisma.checklistItem.findMany({
    where: { taskId },
    orderBy: { order: 'asc' },
  })
}
