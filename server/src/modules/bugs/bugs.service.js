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
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)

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
  const project = await prisma.project.findUnique({ where: { id: bug.task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(bug.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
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
  const project = await prisma.project.findUnique({ where: { id: bug.task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(bug.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
  await prisma.bug.delete({ where: { id: bugId } })
}
