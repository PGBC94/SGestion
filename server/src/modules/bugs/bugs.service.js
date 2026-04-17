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

export async function getBug(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  const bug = await prisma.bug.findUnique({ where: { taskId } })
  if (!bug) {
    const err = new Error('Bug no encontrado.')
    err.status = 404
    throw err
  }
  return bug
}

export async function createBug(taskId, userId, data) {
  await getTaskAndValidateMember(taskId, userId)

  const existing = await prisma.bug.findUnique({ where: { taskId } })
  if (existing) {
    const err = new Error('Esta tarea ya tiene un bug registrado.')
    err.status = 409
    throw err
  }

  return prisma.bug.create({ data: { taskId, ...data } })
}

export async function updateBug(bugId, userId, data) {
  const bug = await prisma.bug.findUnique({
    where: { id: bugId },
    include: { task: true },
  })
  if (!bug) {
    const err = new Error('Bug no encontrado.')
    err.status = 404
    throw err
  }
  const member = await getMember(bug.task.projectId, userId)
  requireMember(member)
  return prisma.bug.update({ where: { id: bugId }, data })
}

export async function deleteBug(bugId, userId) {
  const bug = await prisma.bug.findUnique({
    where: { id: bugId },
    include: { task: true },
  })
  if (!bug) {
    const err = new Error('Bug no encontrado.')
    err.status = 404
    throw err
  }
  const member = await getMember(bug.task.projectId, userId)
  requireMember(member)
  await prisma.bug.delete({ where: { id: bugId } })
}
