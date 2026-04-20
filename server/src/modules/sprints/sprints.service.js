import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireScrumMasterOrAbove,
  requireScrumMaster,
  requireSameCompany,
} from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'
import { snapshotSprintMetrics } from '../analytics/analytics.service.js'

function requireSprint(sprint) {
  if (!sprint) {
    const err = new Error('Sprint no encontrado.')
    err.status = 404
    throw err
  }
}

export async function getSprints(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  return prisma.sprint.findMany({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
  })
}

export async function createSprint(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)

  return prisma.sprint.create({
    data: { ...data, projectId },
  })
}

export async function getSprint(sprintId, userId) {
  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  requireSprint(sprint)

  const project = await prisma.project.findUnique({ where: { id: sprint.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(sprint.projectId, userId)
  requireProjectMember(member)

  return sprint
}

export async function updateSprint(sprintId, userId, data) {
  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  requireSprint(sprint)

  const project = await prisma.project.findUnique({ where: { id: sprint.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(sprint.projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)

  if (sprint.status !== 'PLANNING') {
    const err = new Error('Solo se puede modificar un sprint en planificación.')
    err.status = 409
    throw err
  }

  return prisma.sprint.update({
    where: { id: sprintId },
    data,
  })
}

export async function startSprint(sprintId, userId) {
  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  requireSprint(sprint)

  const project = await prisma.project.findUnique({ where: { id: sprint.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(sprint.projectId, userId)
  requireProjectMember(member)
  requireScrumMaster(member)

  if (sprint.status !== 'PLANNING') {
    const err = new Error('Solo se puede iniciar un sprint en planificación.')
    err.status = 409
    throw err
  }

  // Best-effort pre-check; the partial unique index (SPRT-02) is the atomic backstop.
  // If two concurrent requests race past this check, the DB will reject the second with P2002.
  // Do NOT remove the P2002 catch below — it is the real guard, not this findFirst.
  const existingActive = await prisma.sprint.findFirst({
    where: { projectId: sprint.projectId, status: 'ACTIVE' },
  })
  if (existingActive) {
    const err = new Error('Ya existe un sprint activo en este proyecto.')
    err.status = 409
    throw err
  }

  let updated
  try {
    updated = await prisma.$transaction(async (tx) => {
      const activated = await tx.sprint.update({
        where: { id: sprintId },
        data: { status: 'ACTIVE' },
      })

      // QUAL-03: Snapshot DoD items to all sprint tasks at the moment of activation.
      // Retroactive template changes will not affect already-snapshotted records.
      const sprintTasks = await tx.task.findMany({
        where: { sprintId },
        select: { id: true },
      })
      const dodItems = await tx.dodItem.findMany({
        where: { template: { projectId: sprint.projectId } },
        select: { id: true },
      })

      if (sprintTasks.length > 0 && dodItems.length > 0) {
        await tx.taskDodCompletion.createMany({
          data: sprintTasks.flatMap((task) =>
            dodItems.map((item) => ({
              taskId: task.id,
              dodItemId: item.id,
              completed: false,
            }))
          ),
          skipDuplicates: true,
        })
      }

      return activated
    })
  } catch (e) {
    if (e.code === 'P2002') {
      const err = new Error('Ya existe un sprint activo en este proyecto.')
      err.status = 409
      throw err
    }
    throw e
  }

  emitToProject(sprint.projectId, 'sprint:started', { sprintId })
  return updated
}

export async function completeSprint(sprintId, userId) {
  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  requireSprint(sprint)

  const project = await prisma.project.findUnique({ where: { id: sprint.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(sprint.projectId, userId)
  requireProjectMember(member)
  requireScrumMaster(member)

  if (sprint.status !== 'ACTIVE') {
    const err = new Error('Solo se puede completar un sprint activo.')
    err.status = 409
    throw err
  }

  const result = await prisma.$transaction(async (tx) => {
    const completed = await tx.sprint.update({
      where: { id: sprintId },
      data: { status: 'COMPLETED' },
    })
    await tx.task.updateMany({
      where: { sprintId, status: { not: 'DONE' } },
      data: { sprintId: null, committedAt: null },
    })
    await snapshotSprintMetrics(sprintId, tx)
    return completed
  })

  emitToProject(sprint.projectId, 'sprint:completed', { sprintId }) // AFTER transaction
  emitToProject(sprint.projectId, 'sprint:metricsSnapshotted', { sprintId })
  return result
}

export async function deleteSprint(sprintId, userId) {
  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  requireSprint(sprint)

  const project = await prisma.project.findUnique({ where: { id: sprint.projectId } })
  await requireSameCompany(project, userId)
  const member = await getProjectMember(sprint.projectId, userId)
  requireProjectMember(member)
  requireScrumMasterOrAbove(member)

  if (sprint.status !== 'PLANNING') {
    const err = new Error('Solo se pueden eliminar sprints en planificación.')
    err.status = 409
    throw err
  }

  await prisma.sprint.delete({ where: { id: sprintId } })
  return { deleted: true }
}
