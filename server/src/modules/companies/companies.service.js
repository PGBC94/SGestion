import { prisma } from '../../lib/prisma.js'
import {
  getCompanyMember,
  requireCompanyMember,
  requireCompanyAdmin,
} from '../../lib/permissions.js'

export async function createCompany(userId, { name }) {
  const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-' + Date.now()
  return prisma.$transaction(async (tx) => {
    const company = await tx.company.create({ data: { name, slug } })
    await tx.companyMember.create({
      data: { companyId: company.id, userId, role: 'OWNER' },
    })
    return company
  })
}

export async function getUserCompanies(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } })
  if (user?.isSuperAdmin) {
    return prisma.company.findMany({ orderBy: { createdAt: 'desc' } })
  }
  const memberships = await prisma.companyMember.findMany({
    where: { userId },
    include: { company: true },
  })
  return memberships.map((m) => m.company)
}

export async function getCompany(companyId, userId) {
  const member = await getCompanyMember(companyId, userId)
  requireCompanyMember(member)
  return prisma.company.findUnique({ where: { id: companyId } })
}

export async function updateCompany(companyId, userId, data) {
  const member = await getCompanyMember(companyId, userId)
  requireCompanyAdmin(member)
  return prisma.company.update({ where: { id: companyId }, data })
}

export async function deleteCompany(companyId, userId) {
  const member = await getCompanyMember(companyId, userId)
  if (!member || member.role !== 'OWNER') {
    const err = new Error('Solo el propietario puede eliminar la empresa.')
    err.status = 403
    throw err
  }
  await prisma.company.delete({ where: { id: companyId } })
}

export async function inviteMember(companyId, callerId, { email, role }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)

  const targetUser = await prisma.user.findUnique({ where: { email } })
  if (!targetUser) {
    const err = new Error('Usuario no encontrado.')
    err.status = 404
    throw err
  }

  try {
    return await prisma.companyMember.create({
      data: { companyId, userId: targetUser.id, role },
      include: { user: { select: { id: true, name: true, email: true } } },
    })
  } catch (e) {
    if (e.code === 'P2002') {
      const err = new Error('El usuario ya es miembro de esta empresa.')
      err.status = 409
      throw err
    }
    throw e
  }
}

export async function removeMember(companyId, callerId, targetUserId) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  if (target.role === 'OWNER') {
    const err = new Error('No puedes eliminar al propietario de la empresa.')
    err.status = 400
    throw err
  }
  await prisma.companyMember.delete({
    where: { companyId_userId: { companyId, userId: targetUserId } },
  })
}

export async function listMembers(companyId, userId) {
  const member = await getCompanyMember(companyId, userId)
  requireCompanyMember(member)
  return prisma.companyMember.findMany({
    where: { companyId },
    include: { user: { select: { id: true, name: true, email: true } } },
  })
}

export async function listProjects(companyId, userId) {
  const member = await getCompanyMember(companyId, userId)
  requireCompanyMember(member)
  return prisma.project.findMany({ where: { companyId } })
}

export async function updateMemberRate(companyId, callerId, targetUserId, { hourlyRate, currency }) {
  const caller = await getCompanyMember(companyId, callerId)
  requireCompanyAdmin(caller)
  const target = await getCompanyMember(companyId, targetUserId)
  if (!target) {
    const err = new Error('El usuario no es miembro de esta empresa.')
    err.status = 404
    throw err
  }
  const updateData = { hourlyRate: hourlyRate ?? null }
  if (currency !== undefined) updateData.currency = currency
  return prisma.companyMember.update({
    where: { companyId_userId: { companyId, userId: targetUserId } },
    data: updateData,
    include: { user: { select: { id: true, name: true, email: true } } },
  })
}
