import { prisma } from '../../lib/prisma.js'

async function getMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
}

function requireProject(project) {
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
}

function requireMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

function requireOwnerOrAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

function requireOwner(member) {
  if (!member || member.role !== 'OWNER') {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export async function createProject(ownerId, data) {
  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        name: data.name,
        description: data.description,
        color: data.color,
        status: data.status,
        ownerId,
      },
    })
    await tx.projectMember.create({
      data: {
        projectId: created.id,
        userId: ownerId,
        role: 'OWNER',
      },
    })
    return created
  })
  return project
}

export async function getUserProjects(userId) {
  return prisma.project.findMany({
    where: {
      members: { some: { userId } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getProjectById(projectId, userId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatar: true } },
        },
      },
    },
  })

  requireProject(project)

  const isMember = project.members.some((m) => m.userId === userId)
  if (!isMember) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }

  return project
}

export async function updateProject(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)

  const member = await getMember(projectId, userId)
  requireOwnerOrAdmin(member)

  return prisma.project.update({
    where: { id: projectId },
    data,
  })
}

export async function deleteProject(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)

  const member = await getMember(projectId, userId)
  requireOwner(member)

  await prisma.project.delete({ where: { id: projectId } })
}

export async function addMember(projectId, callerId, { email, role }) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)

  const caller = await getMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  const targetUser = await prisma.user.findUnique({ where: { email } })
  if (!targetUser) {
    const err = new Error('Usuario no encontrado.')
    err.status = 404
    throw err
  }

  try {
    return await prisma.projectMember.create({
      data: {
        projectId,
        userId: targetUser.id,
        role,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
    })
  } catch (e) {
    if (e.code === 'P2002') {
      const err = new Error('El usuario ya es miembro de este proyecto.')
      err.status = 409
      throw err
    }
    throw e
  }
}

export async function removeMember(projectId, callerId, targetUserId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)

  const caller = await getMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  const target = await getMember(projectId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de este proyecto.')
    err.status = 404
    throw err
  }

  if (target.role === 'OWNER') {
    const err = new Error('No se puede remover al propietario del proyecto.')
    err.status = 400
    throw err
  }

  await prisma.projectMember.delete({
    where: { projectId_userId: { projectId, userId: targetUserId } },
  })
}
