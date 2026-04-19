// QUAL-02, QUAL-03: Definition of Done service — stub for Wave 0 test infrastructure
// Full implementation added in Plan 03-04.

/**
 * Returns the DoD template for a project.
 * Requires SCRUM_MASTER role (QUAL-02).
 */
export async function getTemplate(projectId, userId) {
  // TODO: implement in Plan 03-04
  throw new Error('getTemplate not yet implemented')
}

/**
 * Creates a new DoD item in the project template.
 * Requires SCRUM_MASTER role (QUAL-02).
 */
export async function createItem(projectId, userId, data) {
  // TODO: implement in Plan 03-04
  throw new Error('createItem not yet implemented')
}

/**
 * Deletes a DoD item from the project template.
 * Requires SCRUM_MASTER role (QUAL-02).
 */
export async function deleteItem(itemId, userId) {
  // TODO: implement in Plan 03-04
  throw new Error('deleteItem not yet implemented')
}

/**
 * Reorders DoD items in the project template.
 * Requires SCRUM_MASTER role (QUAL-02).
 */
export async function reorderItems(projectId, userId, updates) {
  // TODO: implement in Plan 03-04
  throw new Error('reorderItems not yet implemented')
}
