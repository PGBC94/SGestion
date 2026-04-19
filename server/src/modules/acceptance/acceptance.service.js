// QUAL-01, QUAL-05, QUAL-06: Acceptance Criteria service — stub for Wave 0 test infrastructure
// Full implementation added in Plan 03-02.

/**
 * Returns acceptance criteria items for a task.
 * Requires project membership (QUAL-01).
 */
export async function getAcceptanceCriteria(taskId, userId) {
  // TODO: implement in Plan 03-02
  throw new Error('getAcceptanceCriteria not yet implemented')
}

/**
 * Creates a new acceptance criteria item on a task.
 * Requires project membership (QUAL-01).
 */
export async function createItem(taskId, userId, data) {
  // TODO: implement in Plan 03-02
  throw new Error('createItem not yet implemented')
}

/**
 * Transitions task to IN_REVIEW status.
 * Requires DEVELOPER role and active sprint (QUAL-05).
 */
export async function submitForReview(taskId, userId) {
  // TODO: implement in Plan 03-02
  throw new Error('submitForReview not yet implemented')
}

/**
 * Approves task review, setting firstReviewPassedAt on first approval.
 * Requires PRODUCT_OWNER role (QUAL-06).
 */
export async function approveReview(taskId, userId) {
  // TODO: implement in Plan 03-02
  throw new Error('approveReview not yet implemented')
}

/**
 * Rejects task review with a reason, returning task to IN_PROGRESS.
 * Requires PRODUCT_OWNER role (QUAL-06).
 */
export async function rejectReview(taskId, userId, reason) {
  // TODO: implement in Plan 03-02
  throw new Error('rejectReview not yet implemented')
}
