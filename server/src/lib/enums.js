// server/src/lib/enums.js
// Mirrors Prisma schema enums. Update this file whenever a new enum is added to schema.prisma.
// The corresponding client/src/constants/enums.js must be updated in the same commit.

export const TaskStatus = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
}

export const ProjectRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  VIEWER: 'VIEWER',
}

export const CompanyRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
}

export const ScrumRole = {
  SCRUM_MASTER: 'SCRUM_MASTER',
  PRODUCT_OWNER: 'PRODUCT_OWNER',
  DEVELOPER: 'DEVELOPER',
  VIEWER: 'VIEWER',
}

export const SprintStatus = {
  PLANNING: 'PLANNING',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
}
