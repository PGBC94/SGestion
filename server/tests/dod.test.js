import { describe, it, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findMany: vi.fn() },
    sprint: { findUnique: vi.fn(), update: vi.fn(), findFirst: vi.fn() },
    dodItem: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn(), update: vi.fn() },
    dodTemplate: { findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn() },
    taskDodCompletion: { findMany: vi.fn(), createMany: vi.fn(), update: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { getTemplate, createItem, deleteItem, reorderItems } from '../src/modules/dod/dod.service.js'
import { startSprint } from '../src/modules/sprints/sprints.service.js'

// ─── QUAL-02: DoD template CRUD requires SCRUM_MASTER ────────────────────────

describe('QUAL-02: DoD template CRUD requires SCRUM_MASTER', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('createItem returns 403 when caller is not SCRUM_MASTER')
  it.todo('deleteItem returns 403 when caller is not SCRUM_MASTER')
  it.todo('template is unique per project (upsert creates or returns existing)')
})

// ─── QUAL-03: startSprint creates TaskDodCompletion for all sprint tasks ──────

describe('QUAL-03: startSprint creates TaskDodCompletion for all sprint tasks', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('creates one TaskDodCompletion record per task x dodItem combination')
  it.todo('uses skipDuplicates:true so re-starting is safe')
})

// ─── QUAL-03: DoD snapshot isolation ─────────────────────────────────────────

describe('QUAL-03: DoD snapshot isolation — template change does not affect in-progress tasks', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('TaskDodCompletion records are not updated when DodItem text changes after sprint start')
})
