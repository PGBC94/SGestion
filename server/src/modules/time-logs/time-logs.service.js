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

export async function getTimeLogs(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  return prisma.timeLog.findMany({
    where: { taskId },
    include: { user: { select: { id: true, name: true, avatar: true } } },
    orderBy: { startedAt: 'desc' },
  })
}

export async function startTimer(taskId, userId) {
  const { member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)

  // Check if user has active timer anywhere
  const activeLog = await prisma.timeLog.findFirst({
    where: { userId, endedAt: null },
    include: { task: { select: { id: true, title: true } } },
  })
  if (activeLog) {
    const err = new Error(
      `Ya tienes un timer activo en la tarea "${activeLog.task.title}". Detenlo primero.`
    )
    err.status = 409
    err.activeLogId = activeLog.id
    throw err
  }

  return prisma.timeLog.create({
    data: { taskId, userId, startedAt: new Date() },
    include: { user: { select: { id: true, name: true, avatar: true } } },
  })
}

export async function stopTimer(logId, userId) {
  const log = await prisma.timeLog.findUnique({
    where: { id: logId },
    include: { task: true },
  })
  if (!log) {
    const err = new Error('TimeLog no encontrado.')
    err.status = 404
    throw err
  }
  // Member lookup and VIEWER check before ownership check
  const project = await prisma.project.findUnique({ where: { id: log.task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(log.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
  if (log.userId !== userId) {
    const err = new Error('No puedes detener el timer de otro usuario.')
    err.status = 403
    throw err
  }
  if (log.endedAt) {
    const err = new Error('Este timer ya fue detenido.')
    err.status = 400
    throw err
  }

  const endedAt = new Date()
  const durationMinutes = Math.round((endedAt - log.startedAt) / 60000)

  return prisma.timeLog.update({
    where: { id: logId },
    data: { endedAt, durationMinutes },
    include: { user: { select: { id: true, name: true, avatar: true } } },
  })
}

export async function updateLog(logId, userId, data) {
  const log = await prisma.timeLog.findUnique({
    where: { id: logId },
    include: { task: true },
  })
  if (!log) {
    const err = new Error('TimeLog no encontrado.')
    err.status = 404
    throw err
  }
  const project = await prisma.project.findUnique({ where: { id: log.task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(log.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
  if (log.userId !== userId) {
    const err = new Error('No puedes modificar el registro de tiempo de otro usuario.')
    err.status = 403
    throw err
  }

  // Recalculate duration if dates changed
  const updateData = { ...data }
  if (data.startedAt || data.endedAt) {
    const start = data.startedAt ? new Date(data.startedAt) : log.startedAt
    const end = data.endedAt ? new Date(data.endedAt) : log.endedAt
    if (start && end) {
      updateData.durationMinutes = Math.round((end - start) / 60000)
    }
  }

  return prisma.timeLog.update({
    where: { id: logId },
    data: updateData,
    include: { user: { select: { id: true, name: true, avatar: true } } },
  })
}

export async function deleteLog(logId, userId) {
  const log = await prisma.timeLog.findUnique({
    where: { id: logId },
    include: { task: true },
  })
  if (!log) {
    const err = new Error('TimeLog no encontrado.')
    err.status = 404
    throw err
  }
  const project = await prisma.project.findUnique({ where: { id: log.task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(log.task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)
  if (log.userId !== userId) {
    const err = new Error('No puedes eliminar el registro de tiempo de otro usuario.')
    err.status = 403
    throw err
  }
  await prisma.timeLog.delete({ where: { id: logId } })
}

export async function getTotalTime(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)
  const result = await prisma.timeLog.aggregate({
    where: { taskId, durationMinutes: { not: null } },
    _sum: { durationMinutes: true },
  })
  return { totalMinutes: result._sum.durationMinutes ?? 0 }
}

export async function getProjectTimeLogs(projectId, userId, { dateFrom, dateTo } = {}) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  const where = {
    task: { projectId },
    ...(dateFrom ? { startedAt: { gte: new Date(dateFrom) } } : {}),
    ...(dateTo ? { startedAt: { lte: new Date(dateTo) } } : {}),
  }
  if (member.scrumRole === 'DEVELOPER') {
    where.userId = userId
  }

  return prisma.timeLog.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, avatar: true } },
      task: { select: { id: true, title: true } },
    },
    orderBy: { startedAt: 'desc' },
  })
}
