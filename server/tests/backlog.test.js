import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    project: { findUnique: vi.fn() },
    sprint: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { moveToSprint } from '../src/modules/backlog/backlog.service.js'

// ─── BKLG-03: moveToSprint sets committedAt timestamp ────────────────────────

it('BKLG-03: moveToSprint sets committedAt timestamp on the task', async () => {
  prisma.project.findUnique.mockResolvedValue({ id: 'proj-1', companyId: null })
  prisma.projectMember.findUnique.mockResolvedValue({ scrumRole: 'PRODUCT_OWNER', role: 'ADMIN' })
  prisma.sprint.findUnique.mockResolvedValue({ id: 'sprint-1', projectId: 'proj-1', status: 'PLANNING' })
  prisma.task.findUnique.mockResolvedValue({ id: 'task-1', projectId: 'proj-1' })
  prisma.task.update.mockResolvedValue({ id: 'task-1', sprintId: 'sprint-1', committedAt: new Date() })
  await moveToSprint('proj-1', 'task-1', 'user-1', 'sprint-1')
  expect(prisma.task.update).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ sprintId: 'sprint-1', committedAt: expect.any(Date) }),
    })
  )
})
