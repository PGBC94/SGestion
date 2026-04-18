export const TaskStatus = {
  BACKLOG: 'BACKLOG',
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
}

export const TaskType = {
  FEATURE: 'FEATURE',
  BUG: 'BUG',
  TASK: 'TASK',
  IMPROVEMENT: 'IMPROVEMENT',
}

export const Priority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
}

export const BugStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  FIXED: 'FIXED',
  CLOSED: 'CLOSED',
}

export const ProjectRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  VIEWER: 'VIEWER',
}

export const ProjectStatus = {
  ACTIVE: 'ACTIVE',
  ARCHIVED: 'ARCHIVED',
  COMPLETED: 'COMPLETED',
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

export const KANBAN_COLUMNS = [
  { key: TaskStatus.BACKLOG, label: 'Backlog' },
  { key: TaskStatus.TODO, label: 'Por hacer' },
  { key: TaskStatus.IN_PROGRESS, label: 'En progreso' },
  { key: TaskStatus.IN_REVIEW, label: 'En revisión' },
  { key: TaskStatus.DONE, label: 'Completado' },
]

export const TASK_TYPE_LABELS = {
  [TaskType.FEATURE]: 'Feature',
  [TaskType.BUG]: 'Bug',
  [TaskType.TASK]: 'Tarea',
  [TaskType.IMPROVEMENT]: 'Mejora',
}

export const TASK_TYPE_COLORS = {
  [TaskType.FEATURE]: 'bg-blue-100 text-blue-700',
  [TaskType.BUG]: 'bg-red-100 text-red-700',
  [TaskType.TASK]: 'bg-gray-100 text-gray-700',
  [TaskType.IMPROVEMENT]: 'bg-green-100 text-green-700',
}

export const PRIORITY_COLORS = {
  [Priority.LOW]: 'bg-slate-400',
  [Priority.MEDIUM]: 'bg-yellow-400',
  [Priority.HIGH]: 'bg-orange-500',
  [Priority.CRITICAL]: 'bg-red-600',
}

export const PRIORITY_LABELS = {
  [Priority.LOW]: 'Baja',
  [Priority.MEDIUM]: 'Media',
  [Priority.HIGH]: 'Alta',
  [Priority.CRITICAL]: 'Crítica',
}

export const BUG_STATUS_LABELS = {
  [BugStatus.OPEN]: 'Abierto',
  [BugStatus.IN_PROGRESS]: 'En progreso',
  [BugStatus.FIXED]: 'Corregido',
  [BugStatus.CLOSED]: 'Cerrado',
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

export const SPRINT_KANBAN_COLUMNS = [
  { key: TaskStatus.TODO, label: 'Por hacer' },
  { key: TaskStatus.IN_PROGRESS, label: 'En progreso' },
  { key: TaskStatus.IN_REVIEW, label: 'En revisión' },
  { key: TaskStatus.DONE, label: 'Completado' },
]

export const SCRUM_ROLE_LABELS = {
  [ScrumRole.SCRUM_MASTER]: 'Scrum Master',
  [ScrumRole.PRODUCT_OWNER]: 'Product Owner',
  [ScrumRole.DEVELOPER]: 'Developer',
  [ScrumRole.VIEWER]: 'Viewer',
}

export const SPRINT_STATUS_LABELS = {
  [SprintStatus.PLANNING]: 'Planificación',
  [SprintStatus.ACTIVE]: 'Activo',
  [SprintStatus.COMPLETED]: 'Completado',
}
