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

async function getTaskAndValidateMember(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) {
    const err = new Error('Tarea no encontrada.')
    err.status = 404
    throw err
  }
  const member = await getMember(task.projectId, userId)
  requireMember(member)
  return task
}

export async function getChecklist(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  return prisma.checklistItem.findMany({
    where: { taskId },
    orderBy: { order: 'asc' },
  })
}

export async function createItem(taskId, userId, { text }) {
  await getTaskAndValidateMember(taskId, userId)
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
  await getTaskAndValidateMember(item.taskId, userId)
  return prisma.checklistItem.update({ where: { id: itemId }, data })
}

export async function deleteItem(itemId, userId) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Item no encontrado.')
    err.status = 404
    throw err
  }
  await getTaskAndValidateMember(item.taskId, userId)
  await prisma.checklistItem.delete({ where: { id: itemId } })
}

export async function reorderItems(taskId, userId, updates) {
  await getTaskAndValidateMember(taskId, userId)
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
