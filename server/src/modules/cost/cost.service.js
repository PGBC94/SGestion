import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireSameCompany,
} from '../../lib/permissions.js'

function stripCostFields(breakdown) {
  return breakdown.map(({ hourlyRate, estimatedCost, actualCost, ...rest }) => rest)
}

export async function getCostBreakdown(projectId, sprintId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  // Actual hours per developer (groupBy extends getTotalTime pattern)
  const actualRaw = await prisma.timeLog.groupBy({
    by: ['userId'],
    where: {
      task: {
        projectId,
        ...(sprintId ? { sprintId } : {}),
      },
      durationMinutes: { not: null },
    },
    _sum: { durationMinutes: true },
  })
  const actualMap = Object.fromEntries(
    actualRaw.map((r) => [r.userId, (r._sum.durationMinutes ?? 0) / 60])
  )

  // Estimated hours per developer
  const estimatedRaw = await prisma.task.groupBy({
    by: ['assigneeId'],
    where: {
      projectId,
      ...(sprintId ? { sprintId } : {}),
      assigneeId: { not: null },
      estimatedHours: { not: null },
    },
    _sum: { estimatedHours: true },
  })
  const estimatedMap = Object.fromEntries(
    estimatedRaw.map((r) => [r.assigneeId, r._sum.estimatedHours ?? 0])
  )

  // Developers in this project (for rate and name lookup)
  const projectMembers = await prisma.projectMember.findMany({
    where: { projectId },
    include: { user: { select: { id: true, name: true } } },
  })
  const developerIds = projectMembers.map((pm) => pm.userId)

  // Hourly rates — filter to project members only (cross-company guard)
  // When project.companyId is null (legacy projects), returns [] — all rates default to 0
  const companyMembers = project.companyId
    ? await prisma.companyMember.findMany({
        where: { companyId: project.companyId, userId: { in: developerIds } },
      })
    : []
  const rateMap = Object.fromEntries(
    companyMembers.map((cm) => [
      cm.userId,
      { rate: cm.hourlyRate, currency: cm.currency ?? 'USD' },
    ])
  )

  // Filter out project members who are no longer company members (stale membership)
  const companyMemberUserIds = new Set(companyMembers.map((cm) => cm.userId))
  const activeProjectMembers = project.companyId
    ? projectMembers.filter((pm) => companyMemberUserIds.has(pm.userId))
    : projectMembers

  // Application-layer multiply (Prisma cannot cross-table SUM x JOIN in one query)
  // NOTE: always call Number(hourlyRate) — Prisma returns Prisma.Decimal, not a JS number
  const breakdown = activeProjectMembers.map((pm) => {
    const rateNum = rateMap[pm.userId]?.rate ? Number(rateMap[pm.userId].rate) : 0
    const currency = rateMap[pm.userId]?.currency ?? 'USD'
    const estimatedHours = estimatedMap[pm.userId] ?? 0
    const actualHours = actualMap[pm.userId] ?? 0
    return {
      developerId: pm.userId,
      name: pm.user.name,
      estimatedHours,
      actualHours,
      hourlyRate: rateNum,
      currency,
      estimatedCost: estimatedHours * rateNum,
      actualCost: actualHours * rateNum,
    }
  })

  // COST-06: strip cost fields server-side for DEVELOPER role
  if (member.scrumRole === 'DEVELOPER') {
    return stripCostFields(breakdown)
  }
  return breakdown
}
