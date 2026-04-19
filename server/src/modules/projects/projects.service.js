import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireOwnerOrAdmin,
  requireOwner,
  requireSameCompany,
} from '../../lib/permissions.js'

function requireProject(project) {
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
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
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } })
  if (user?.isSuperAdmin) {
    return prisma.project.findMany({ orderBy: { createdAt: 'desc' } })
  }
  return prisma.project.findMany({
    where: {
      members: { some: { userId } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getProjectById(projectId, userId) {
  const [project, user] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatar: true } },
          },
        },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } }),
  ])

  requireProject(project)

  if (!user?.isSuperAdmin) {
    await requireSameCompany(project, userId)
    const isMember = project.members.some((m) => m.userId === userId)
    if (!isMember) {
      const err = new Error('No tienes acceso a este proyecto.')
      err.status = 403
      throw err
    }
  }

  return project
}

export async function updateProject(projectId, userId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, userId)

  const member = await getProjectMember(projectId, userId)
  requireOwnerOrAdmin(member)

  return prisma.project.update({
    where: { id: projectId },
    data,
  })
}

export async function deleteProject(projectId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, userId)

  const member = await getProjectMember(projectId, userId)
  requireOwner(member)

  await prisma.project.delete({ where: { id: projectId } })
}

export async function addMember(projectId, callerId, { email, role }) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, callerId)

  const caller = await getProjectMember(projectId, callerId)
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

export async function updateScrumRole(projectId, callerId, memberId, scrumRole) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, callerId)
  const caller = await getProjectMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  const target = await getProjectMember(projectId, memberId)
  if (!target) {
    const err = new Error('Miembro no encontrado en este proyecto.')
    err.status = 404
    throw err
  }

  return prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId: memberId } },
    data: { scrumRole },
    include: {
      user: { select: { id: true, name: true, email: true, avatar: true } },
    },
  })
}

export async function removeMember(projectId, callerId, targetUserId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  requireProject(project)
  await requireSameCompany(project, callerId)

  const caller = await getProjectMember(projectId, callerId)
  requireOwnerOrAdmin(caller)

  const target = await getProjectMember(projectId, targetUserId)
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
