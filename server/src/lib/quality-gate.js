import { prisma } from './prisma.js'

/**
 * Asserts that all Acceptance Criteria and Definition of Done items for a task
 * are completed before allowing the task to be moved to DONE status.
 *
 * Must be called by ALL three code paths that can set status = 'DONE':
 *   1. tasks.service.updateStatus()
 *   2. tasks.service.updateTask() when body includes status
 *   3. tasks.service.reorderTasks() when destination is DONE
 *
 * @param {string} taskId
 * @param {object|null} tx - Prisma transaction client (optional, pass when inside $transaction)
 */
export async function assertDodAcClear(taskId, tx) {
  const db = tx ?? prisma

  const failedAc = await db.acceptanceCriteria.count({
    where: { taskId, passed: false },
  })
  if (failedAc > 0) {
    const err = new Error(
      `La tarea tiene ${failedAc} criterio(s) de aceptación sin aprobar.`
    )
    err.status = 422
    throw err
  }

  const incompleteDod = await db.taskDodCompletion.count({
    where: { taskId, completed: false },
  })
  if (incompleteDod > 0) {
    const err = new Error(
      `La tarea tiene ${incompleteDod} ítem(s) de DoD sin completar.`
    )
    err.status = 422
    throw err
  }
}
