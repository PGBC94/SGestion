import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireNotViewer,
  requireScrumMaster,
  requireSameCompany,
} from '../../lib/permissions.js'
import { emitToProject } from '../../lib/socket.js'

// ─── Internal helpers ─────────────────────────────────────────────────────────

async function getProjectAndValidateMember(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)
  return { project, member }
}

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

// ─── Template management (SCRUM_MASTER only for mutations) ────────────────────

export async function getTemplate(projectId, userId) {
  await getProjectAndValidateMember(projectId, userId)

  const template = await prisma.dodTemplate.findUnique({
    where: { projectId },
    include: {
      items: {
        orderBy: { order: 'asc' },
      },
    },
  })

  if (!template) {
    return { id: null, projectId, items: [] }
  }

  return template
}

export async function createItem(projectId, userId, { text }) {
  const { member } = await getProjectAndValidateMember(projectId, userId)
  requireScrumMaster(member)

  // Upsert template — create if not exists, no-op update if already exists
  const template = await prisma.dodTemplate.upsert({
    where: { projectId },
    create: { projectId },
    update: {},
  })

  const count = await prisma.dodItem.count({ where: { templateId: template.id } })

  return prisma.dodItem.create({
    data: {
      templateId: template.id,
      text,
      order: count,
    },
  })
}

export async function updateItem(itemId, userId, { text }) {
  const item = await prisma.dodItem.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Item no encontrado.')
    err.status = 404
    throw err
  }

  const template = await prisma.dodTemplate.findUnique({ where: { id: item.templateId } })
  const { member } = await getProjectAndValidateMember(template.projectId, userId)
  requireScrumMaster(member)

  return prisma.dodItem.update({ where: { id: itemId }, data: { text } })
}

export async function deleteItem(itemId, userId) {
  const item = await prisma.dodItem.findUnique({ where: { id: itemId } })
  if (!item) {
    const err = new Error('Item no encontrado.')
    err.status = 404
    throw err
  }

  const template = await prisma.dodTemplate.findUnique({ where: { id: item.templateId } })
  const { member } = await getProjectAndValidateMember(template.projectId, userId)
  requireScrumMaster(member)

  await prisma.dodItem.delete({ where: { id: itemId } })
}

export async function reorderItems(projectId, userId, updates) {
  const { member } = await getProjectAndValidateMember(projectId, userId)
  requireScrumMaster(member)

  await prisma.$transaction(
    updates.map((u) =>
      prisma.dodItem.update({ where: { id: u.id }, data: { order: u.order } })
    )
  )

  return getTemplate(projectId, userId)
}

// ─── Task DoD completion ──────────────────────────────────────────────────────

export async function getDodForTask(taskId, userId) {
  await getTaskAndValidateMember(taskId, userId)

  return prisma.taskDodCompletion.findMany({
    where: { taskId },
    include: { dodItem: { select: { text: true, order: true } } },
    orderBy: { dodItem: { order: 'asc' } },
  })
}

export async function toggleCompletion(taskId, dodItemId, userId, { completed }) {
  const { task, member } = await getTaskAndValidateMember(taskId, userId)
  requireNotViewer(member)

  const record = await prisma.taskDodCompletion.update({
    where: { taskId_dodItemId: { taskId, dodItemId } },
    data: { completed },
    include: { dodItem: { select: { text: true, order: true } } },
  })

  emitToProject(task.projectId, 'dod:updated', { taskId, dodItemId, completed })

  return record
}
