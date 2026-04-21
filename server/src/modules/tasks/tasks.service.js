import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireNotViewer,
  requireSameCompany,
} from '../../lib/permissions.js'
import { assertDodAcClear } from '../../lib/quality-gate.js'

function requireTask(task) {
  if (!task) {
    const err = new Error('Tarea no encontrada.')
    err.status = 404
    throw err
  }
}

export async function getTasks(projectId, userId, filters = {}) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  const where = { projectId }
  if (filters.status) where.status = filters.status
  if (filters.type) where.type = filters.type
  if (filters.priority) where.priority = filters.priority
  if (filters.assigneeId) where.assigneeId = filters.assigneeId
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ]
  }
  if (filters.sprintId) where.sprintId = filters.sprintId

  return prisma.task.findMany({
    where,
    orderBy: [{ status: 'asc' }, { order: 'asc' }],
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      reporter: { select: { id: true, name: true, avatar: true } },
      labels: { include: { label: true } },
      _count: {
        select: { checklist: true, timeLogs: true },
      },
      bug: { select: { id: true, status: true, severity: true } },
    },
  })
}

export async function createTask(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) { const err = new Error('Proyecto no encontrado.'); err.status = 404; throw err }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  if (data.assigneeId) {
    const assigneeMember = await getProjectMember(projectId, data.assigneeId)
    if (!assigneeMember) {
      const err = new Error('El usuario asignado no es miembro de este proyecto.')
      err.status = 400
      throw err
    }
  }

  const count = await prisma.task.count({ where: { projectId, status: data.status ?? 'BACKLOG' } })

  return prisma.task.create({
    data: {
      ...data,
      projectId,
      reporterId: userId,
      order: count,
    },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      reporter: { select: { id: true, name: true, avatar: true } },
      labels: { include: { label: true } },
      _count: { select: { checklist: true, timeLogs: true } },
      bug: { select: { id: true, status: true, severity: true } },
    },
  })
}

export async function getTask(taskId, userId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      reporter: { select: { id: true, name: true, avatar: true } },
      checklist: { orderBy: { order: 'asc' } },
      bug: true,
      timeLogs: {
        include: { user: { select: { id: true, name: true, avatar: true } } },
        orderBy: { startedAt: 'desc' },
      },
      labels: { include: { label: true } },
      sprint: { select: { id: true, status: true } },
      acceptanceCriteria: { orderBy: { order: 'asc' } },
      dodCompletions: {
        include: { dodItem: { select: { text: true, order: true } } },
        orderBy: { dodItem: { order: 'asc' } },
      },
    },
  })

  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)

  return task
}

export async function updateTask(taskId, userId, data) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  if (data.storyPoints !== undefined) {
    if (task.sprintId) {
      const sprint = await prisma.sprint.findUnique({
        where: { id: task.sprintId },
        select: { status: true },
      })
      if (sprint?.status === 'ACTIVE') {
        const err = new Error('Los puntos de historia no se pueden modificar durante un sprint activo.')
        err.status = 422
        throw err
      }
    }
  }

  if (data.assigneeId) {
    const assigneeMember = await getProjectMember(task.projectId, data.assigneeId)
    if (!assigneeMember) {
      const err = new Error('El usuario asignado no es miembro de este proyecto.')
      err.status = 400
      throw err
    }
  }

  const taskInclude = {
    assignee: { select: { id: true, name: true, avatar: true } },
    reporter: { select: { id: true, name: true, avatar: true } },
    labels: { include: { label: true } },
    _count: { select: { checklist: true, timeLogs: true } },
    bug: { select: { id: true, status: true, severity: true } },
  }

  if (data.status === 'DONE') {
    return prisma.$transaction(async (tx) => {
      await assertDodAcClear(taskId, tx)
      return tx.task.update({ where: { id: taskId }, data, include: taskInclude })
    })
  }

  return prisma.task.update({ where: { id: taskId }, data, include: taskInclude })
}

export async function deleteTask(taskId, userId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireOwnerOrAdmin(member)

  await prisma.task.delete({ where: { id: taskId } })
}

export async function updateStatus(taskId, userId, status) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  if (status === 'DONE') {
    return prisma.$transaction(async (tx) => {
      await assertDodAcClear(taskId, tx)
      return tx.task.update({ where: { id: taskId }, data: { status } })
    })
  }

  return prisma.task.update({ where: { id: taskId }, data: { status } })
}

export async function reorderTasks(userId, updates) {
  // Validate all tasks belong to projects where user is a member
  const taskIds = updates.map((u) => u.id)
  const tasks = await prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, projectId: true },
  })

  if (tasks.length !== taskIds.length) {
    const err = new Error('Una o más tareas no encontradas.')
    err.status = 404
    throw err
  }

  const projectIds = [...new Set(tasks.map((t) => t.projectId))]
  if (projectIds.length > 1) {
    const err = new Error('No se pueden reordenar tareas de múltiples proyectos en una sola operación.')
    err.status = 400
    throw err
  }
  for (const projectId of projectIds) {
    const project = await prisma.project.findUnique({ where: { id: projectId } })
    await requireSameCompany(project, userId)
    const member = await getProjectMember(projectId, userId)
    requireProjectMember(member)
    requireNotViewer(member)
  }

  await prisma.$transaction(async (tx) => {
    for (const u of updates) {
      if (u.status === 'DONE') {
        await assertDodAcClear(u.id, tx)
      }
      await tx.task.update({
        where: { id: u.id },
        data: {
          order: u.order,
          ...(u.status ? { status: u.status } : {}),
        },
      })
    }
  })

  // Return updated tasks grouped by project
  return prisma.task.findMany({
    where: { id: { in: taskIds } },
    select: { id: true, order: true, status: true },
  })
}

export async function addLabel(taskId, userId, labelId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  // Verify label belongs to same project
  const label = await prisma.label.findUnique({ where: { id: labelId } })
  if (!label || label.projectId !== task.projectId) {
    const err = new Error('Label no encontrada en este proyecto.')
    err.status = 404
    throw err
  }

  try {
    await prisma.taskLabel.create({ data: { taskId, labelId } })
  } catch (e) {
    if (e.code === 'P2002') return // Already exists, ignore
    throw e
  }

  return prisma.task.findUnique({
    where: { id: taskId },
    include: { labels: { include: { label: true } } },
  })
}

export async function removeLabel(taskId, userId, labelId) {
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  requireTask(task)

  const project = await prisma.project.findUnique({ where: { id: task.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(task.projectId, userId)
  requireProjectMember(member)
  requireNotViewer(member)

  await prisma.taskLabel.deleteMany({ where: { taskId, labelId } })
}
