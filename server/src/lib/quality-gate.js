// QUAL-04: Quality gate utility — stub for Wave 0 test infrastructure
// Full implementation added in Plan 03-03.
// Called by: updateStatus(), updateTask() (with status), reorderTasks() (to DONE column)

/**
 * Throws HTTP 422 if any AC item is unpassed or any DoD item is incomplete.
 * Must be called inside the same transaction that writes the status change.
 *
 * @param {string} taskId
 * @param {object} tx - Prisma transaction client
 */
export async function assertDodAcClear(taskId, tx) {
  // TODO: implement in Plan 03-03
  throw new Error('assertDodAcClear not yet implemented')
}
