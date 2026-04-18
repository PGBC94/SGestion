import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireProductOwner,
  requireSameCompany,
} from '../../lib/permissions.js'

function requireProject(project) {
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
}

export async function getBacklog(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  return prisma.task.findMany({
    where: { projectId, sprintId: null },
    orderBy: { order: 'asc' },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
      labels: { include: { label: true } },
      sprint: { select: { id: true, name: true, status: true } },
    },
  })
}

export async function reorderBacklog(projectId, userId, updates) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireProductOwner(member)

  const taskIds = updates.map((u) => u.id)
  const owned = await prisma.task.findMany({
    where: { id: { in: taskIds }, projectId },
    select: { id: true },
  })
  if (owned.length !== taskIds.length) {
    const err = new Error('Una o más tareas no pertenecen a este proyecto.')
    err.status = 400
    throw err
  }

  await prisma.$transaction(
    updates.map((u) => prisma.task.update({ where: { id: u.id }, data: { order: u.order } }))
  )

  return { reordered: updates.length }
}

export async function moveToSprint(projectId, taskId, userId, sprintId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireProductOwner(member)

  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  if (!sprint || sprint.projectId !== projectId) {
    const err = new Error('Sprint no encontrado.')
    err.status = 404
    throw err
  }
  if (sprint.status === 'COMPLETED') {
    const err = new Error('No se puede agregar tareas a un sprint completado.')
    err.status = 409
    throw err
  }

  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } })
  if (!task || task.projectId !== projectId) {
    const err = new Error('Tarea no encontrada en este proyecto.')
    err.status = 404
    throw err
  }

  return prisma.task.update({
    where: { id: taskId },
    data: { sprintId, committedAt: new Date() },
    include: {
      assignee: { select: { id: true, name: true, avatar: true } },
    },
  })
}
