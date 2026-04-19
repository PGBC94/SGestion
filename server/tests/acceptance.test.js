import { describe, it, vi, beforeEach } from 'vitest'

// Mock prisma before importing service (vitest hoists these)
vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    project: { findUnique: vi.fn() },
    projectMember: { findUnique: vi.fn() },
    companyMember: { findUnique: vi.fn() },
    task: { findUnique: vi.fn(), update: vi.fn() },
    sprint: { findUnique: vi.fn() },
    acceptanceCriteria: { findMany: vi.fn(), create: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import { prisma } from '../src/lib/prisma.js'
import { submitForReview, approveReview, rejectReview, getAcceptanceCriteria, createItem } from '../src/modules/acceptance/acceptance.service.js'

// ─── QUAL-01: AC item CRUD requires project membership ───────────────────────

describe('QUAL-01: AC item CRUD requires project membership', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('getAcceptanceCriteria returns 404 when task not found')
  it.todo('createItem returns items ordered by creation order')
})

// ─── QUAL-05: submitForReview transitions task to IN_REVIEW ──────────────────

describe('QUAL-05: submitForReview transitions task to IN_REVIEW', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('transitions task status to IN_REVIEW when task is in active sprint')
  it.todo('returns 422 when task is not in an active sprint')
  it.todo('returns 403 when caller is not DEVELOPER')
})

// ─── QUAL-06: approveReview requires PRODUCT_OWNER ───────────────────────────

describe('QUAL-06: approveReview requires PRODUCT_OWNER', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('returns 403 when caller is not PRODUCT_OWNER')
  it.todo('sets firstReviewPassedAt only on first approval (not overwritten on re-approval)')
  it.todo('returns task to IN_PROGRESS after approval (not DONE)')
})

// ─── QUAL-06: rejectReview returns task to IN_PROGRESS with reason ────────────

describe('QUAL-06: rejectReview returns task to IN_PROGRESS with reason', () => {
  beforeEach(() => vi.clearAllMocks())

  it.todo('updates task status to IN_PROGRESS and sets rejectionReason')
  it.todo('returns 422 when reason is blank or empty string')
  it.todo('returns 403 when caller is not PRODUCT_OWNER')
})
