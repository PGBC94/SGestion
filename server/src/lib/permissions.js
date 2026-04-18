import { prisma } from './prisma.js'

// ─── Project-level guards ─────────────────────────────────────────────────────

export async function getProjectMember(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
}

export function requireProjectMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

export function requireOwnerOrAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export function requireOwner(member) {
  if (!member || member.role !== 'OWNER') {
    const err = new Error('No tienes permisos para esta acción.')
    err.status = 403
    throw err
  }
}

export function requireNotViewer(member) {
  if (!member || member.role === 'VIEWER') {
    const err = new Error('Los observadores no pueden realizar esta acción.')
    err.status = 403
    throw err
  }
}

// ─── Tenant isolation ─────────────────────────────────────────────────────────
// ASYNC — callers must await this guard.
// Allows access when project.companyId IS NULL (legacy projects created before multi-tenancy).

export async function requireSameCompany(project, callerId) {
  if (!project.companyId) return
  const membership = await getCompanyMember(project.companyId, callerId)
  if (!membership) {
    const err = new Error('No tienes acceso a este proyecto.')
    err.status = 403
    throw err
  }
}

// ─── Company-level guards ─────────────────────────────────────────────────────

export async function getCompanyMember(companyId, userId) {
  return prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
  })
}

export function requireCompanyMember(member) {
  if (!member) {
    const err = new Error('No tienes acceso a esta empresa.')
    err.status = 403
    throw err
  }
}

export function requireCompanyAdmin(member) {
  if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
    const err = new Error('No tienes permisos de administrador en esta empresa.')
    err.status = 403
    throw err
  }
}

// ─── Scrum role guards ────────────────────────────────────────────────────────

export function requireScrumMasterOrAbove(member) {
  if (!member || (member.scrumRole !== 'SCRUM_MASTER' && member.scrumRole !== 'PRODUCT_OWNER')) {
    const err = new Error('Se requiere rol de Scrum Master o Product Owner.')
    err.status = 403
    throw err
  }
}

export function requireProductOwner(member) {
  if (!member || member.scrumRole !== 'PRODUCT_OWNER') {
    const err = new Error('Se requiere rol de Product Owner.')
    err.status = 403
    throw err
  }
}

export function requireScrumMaster(member) {
  if (!member || member.scrumRole !== 'SCRUM_MASTER') {
    const err = new Error('Se requiere rol de Scrum Master.')
    err.status = 403
    throw err
  }
}
