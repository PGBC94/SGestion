import { prisma } from '../../lib/prisma.js'
import {
  getProjectMember,
  requireProjectMember,
  requireSameCompany,
} from '../../lib/permissions.js'

// ─── snapshotSprintMetrics ────────────────────────────────────────────────────
// Called INSIDE prisma.$transaction in completeSprint (ANLT-05).
// Takes tx (Prisma transaction client) — do NOT call with prisma.* outside tx.
// Does NOT call requireSameCompany — called from service layer inside transaction.

export async function snapshotSprintMetrics(sprintId, tx) {
  // 1. Get all developers who had tasks in this sprint
  const allTaskDevs = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, assigneeId: { not: null } },
  })
  const developerIds = allTaskDevs.map((r) => r.assigneeId)
  if (developerIds.length === 0) return // no tasks assigned — nothing to snapshot

  // 2. Velocity: story points completed (DONE)
  const velocityRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, status: 'DONE', assigneeId: { not: null }, storyPoints: { not: null } },
    _sum: { storyPoints: true },
  })
  const velocityMap = Object.fromEntries(
    velocityRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0])
  )

  // 3. Committed points: story points for tasks committed to sprint
  const committedPointRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: {
      sprintId,
      committedAt: { not: null },
      assigneeId: { not: null },
      storyPoints: { not: null },
    },
    _sum: { storyPoints: true },
  })
  const committedPointMap = Object.fromEntries(
    committedPointRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0])
  )

  // 4. Commitment rate numerator: tasks DONE that were committed
  const doneCommittedRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, status: 'DONE', committedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const doneCommittedMap = Object.fromEntries(
    doneCommittedRows.map((r) => [r.assigneeId, r._count._all])
  )

  // 5. Commitment rate denominator: tasks committed (regardless of DONE status)
  const committedTaskRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, committedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const committedTaskMap = Object.fromEntries(
    committedTaskRows.map((r) => [r.assigneeId, r._count._all])
  )

  // 6. Quality pass numerator: tasks where firstReviewPassedAt IS NOT NULL
  const qualPassRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: { sprintId, firstReviewPassedAt: { not: null }, assigneeId: { not: null } },
    _count: { _all: true },
  })
  const qualPassMap = Object.fromEntries(qualPassRows.map((r) => [r.assigneeId, r._count._all]))

  // 7. Quality denominator: tasks submitted for review (passed OR rejected at least once)
  const reviewedRows = await tx.task.groupBy({
    by: ['assigneeId'],
    where: {
      sprintId,
      assigneeId: { not: null },
      OR: [{ firstReviewPassedAt: { not: null } }, { rejectionReason: { not: null } }],
    },
    _count: { _all: true },
  })
  const reviewedMap = Object.fromEntries(reviewedRows.map((r) => [r.assigneeId, r._count._all]))

  // 8. Assemble and insert SprintMetric rows
  const data = developerIds.map((uid) => {
    const committedTasks = committedTaskMap[uid] ?? 0
    const doneTasks = doneCommittedMap[uid] ?? 0
    const reviewed = reviewedMap[uid] ?? 0
    const passed = qualPassMap[uid] ?? 0
    return {
      sprintId,
      userId: uid,
      velocity: velocityMap[uid] ?? 0,
      committed: committedPointMap[uid] ?? 0,
      commitmentRate: committedTasks === 0 ? 0 : doneTasks / committedTasks,
      qualityRate: reviewed === 0 ? 0 : passed / reviewed,
    }
  })

  if (data.length > 0) {
    await tx.sprintMetric.createMany({ data, skipDuplicates: true })
  }
}

// ─── getSprintAnalytics ───────────────────────────────────────────────────────
// Returns per-developer metrics for a sprint.
// COMPLETED sprint: reads SprintMetric snapshot.
// ACTIVE sprint: computes live via groupBy (D-04: anchors on projectMember list).
// DEVELOPER role: returns only caller's own row (server-side, T-05-03-01).

export async function getSprintAnalytics(projectId, sprintId, userId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, userId)
  const member = await getProjectMember(projectId, userId)
  requireProjectMember(member)

  // CR-01: null sprintId (no sprint selected) → return empty array instead of 404
  if (!sprintId) return []

  const sprint = await prisma.sprint.findUnique({ where: { id: sprintId } })
  if (!sprint || sprint.projectId !== projectId) {
    const err = new Error('Sprint no encontrado.')
    err.status = 404
    throw err
  }

  let allRows

  if (sprint.status === 'COMPLETED') {
    // Read from snapshot — normalize to flat shape to match ACTIVE live-computation output (CR-02)
    const raw = await prisma.sprintMetric.findMany({
      where: { sprintId },
      include: { user: { select: { id: true, name: true, email: true } } },
    })
    allRows = raw.map((row) => ({
      userId: row.userId,
      name: row.user?.name ?? null,
      email: row.user?.email ?? null,
      velocity: row.velocity,
      committed: row.committed,
      commitmentRate: row.commitmentRate,
      qualityRate: row.qualityRate,
    }))
  } else {
    // Live computation (ACTIVE or PLANNING) — D-04: anchor on developer list
    const developers = await prisma.projectMember.findMany({
      where: { projectId, scrumRole: 'DEVELOPER' },
      include: { user: { select: { id: true, name: true, email: true } } },
    })

    // Run all 6 groupBy queries using prisma.* (not tx — no transaction here)
    const velocityRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: { sprintId, status: 'DONE', assigneeId: { not: null }, storyPoints: { not: null } },
      _sum: { storyPoints: true },
    })
    const velocityMap = Object.fromEntries(
      velocityRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0])
    )

    const committedPointRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: {
        sprintId,
        committedAt: { not: null },
        assigneeId: { not: null },
        storyPoints: { not: null },
      },
      _sum: { storyPoints: true },
    })
    const committedPointMap = Object.fromEntries(
      committedPointRows.map((r) => [r.assigneeId, r._sum.storyPoints ?? 0])
    )

    const doneCommittedRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: { sprintId, status: 'DONE', committedAt: { not: null }, assigneeId: { not: null } },
      _count: { _all: true },
    })
    const doneCommittedMap = Object.fromEntries(
      doneCommittedRows.map((r) => [r.assigneeId, r._count._all])
    )

    const committedTaskRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: { sprintId, committedAt: { not: null }, assigneeId: { not: null } },
      _count: { _all: true },
    })
    const committedTaskMap = Object.fromEntries(
      committedTaskRows.map((r) => [r.assigneeId, r._count._all])
    )

    const qualPassRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: { sprintId, firstReviewPassedAt: { not: null }, assigneeId: { not: null } },
      _count: { _all: true },
    })
    const qualPassMap = Object.fromEntries(qualPassRows.map((r) => [r.assigneeId, r._count._all]))

    const reviewedRows = await prisma.task.groupBy({
      by: ['assigneeId'],
      where: {
        sprintId,
        assigneeId: { not: null },
        OR: [{ firstReviewPassedAt: { not: null } }, { rejectionReason: { not: null } }],
      },
      _count: { _all: true },
    })
    const reviewedMap = Object.fromEntries(reviewedRows.map((r) => [r.assigneeId, r._count._all]))

    // Merge: every developer gets a row, defaulting to 0 for missing groupBy results (D-04)
    allRows = developers.map((dev) => {
      const uid = dev.userId
      const committedTasks = committedTaskMap[uid] ?? 0
      const doneTasks = doneCommittedMap[uid] ?? 0
      const reviewed = reviewedMap[uid] ?? 0
      const passed = qualPassMap[uid] ?? 0
      return {
        userId: uid,
        name: dev.user.name,
        email: dev.user.email,
        velocity: velocityMap[uid] ?? 0,
        committed: committedPointMap[uid] ?? 0,
        commitmentRate: committedTasks === 0 ? 0 : doneTasks / committedTasks,
        qualityRate: reviewed === 0 ? 0 : passed / reviewed,
      }
    })
  }

  // T-05-03-01: Server-side role gate — DEVELOPER sees only their own row
  if (member.scrumRole === 'DEVELOPER') {
    return allRows.filter((row) => row.userId === userId)
  }
  return allRows
}

// ─── getCumulativeAnalytics ───────────────────────────────────────────────────
// Returns all completed sprint metrics for a given userId across project history.
// Server endpoint built in Phase 5 but no UI consumer until Phase 6.
// T-05-03-03: DEVELOPER role can only request their own userId.

export async function getCumulativeAnalytics(projectId, targetUserId, callerUserId) {
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project) {
    const err = new Error('Proyecto no encontrado.')
    err.status = 404
    throw err
  }
  await requireSameCompany(project, callerUserId)
  const member = await getProjectMember(projectId, callerUserId)
  requireProjectMember(member)

  // T-05-03-03: DEVELOPER can only request their own cumulative analytics
  if (member.scrumRole === 'DEVELOPER' && targetUserId !== callerUserId) {
    return []
  }

  return prisma.sprintMetric.findMany({
    where: { userId: targetUserId, sprint: { projectId } },
    include: { sprint: { select: { id: true, name: true, startDate: true, endDate: true } } },
    orderBy: { sprint: { startDate: 'asc' } },
  })
}
