-- Phase 1 addendum: isSuperAdmin
ALTER TABLE "User" ADD COLUMN "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;

-- Phase 3: Quality Gates — Task fields
ALTER TABLE "Task"
  ADD COLUMN "firstReviewPassedAt" TIMESTAMP(3),
  ADD COLUMN "rejectionReason" TEXT;

-- Phase 4: Estimation & Cost — CompanyMember fields
ALTER TABLE "CompanyMember"
  ADD COLUMN "hourlyRate" DECIMAL(10,2),
  ADD COLUMN "currency" TEXT DEFAULT 'USD';

-- Phase 3: AcceptanceCriteria
CREATE TABLE "AcceptanceCriteria" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcceptanceCriteria_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AcceptanceCriteria_taskId_idx" ON "AcceptanceCriteria"("taskId");

ALTER TABLE "AcceptanceCriteria"
  ADD CONSTRAINT "AcceptanceCriteria_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phase 3: DodTemplate
CREATE TABLE "DodTemplate" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DodTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DodTemplate_projectId_key" ON "DodTemplate"("projectId");

ALTER TABLE "DodTemplate"
  ADD CONSTRAINT "DodTemplate_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phase 3: DodItem
CREATE TABLE "DodItem" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DodItem_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "DodItem"
  ADD CONSTRAINT "DodItem_templateId_fkey"
  FOREIGN KEY ("templateId") REFERENCES "DodTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phase 3: TaskDodCompletion
CREATE TABLE "TaskDodCompletion" (
    "taskId" TEXT NOT NULL,
    "dodItemId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "TaskDodCompletion_pkey" PRIMARY KEY ("taskId","dodItemId")
);

ALTER TABLE "TaskDodCompletion"
  ADD CONSTRAINT "TaskDodCompletion_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskDodCompletion"
  ADD CONSTRAINT "TaskDodCompletion_dodItemId_fkey"
  FOREIGN KEY ("dodItemId") REFERENCES "DodItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phase 5: SprintMetric
CREATE TABLE "SprintMetric" (
    "id" TEXT NOT NULL,
    "sprintId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "velocity" INTEGER NOT NULL DEFAULT 0,
    "committed" INTEGER NOT NULL DEFAULT 0,
    "qualityRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "commitmentRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "SprintMetric_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SprintMetric_sprintId_userId_key" ON "SprintMetric"("sprintId", "userId");

CREATE INDEX "SprintMetric_userId_idx" ON "SprintMetric"("userId");

ALTER TABLE "SprintMetric"
  ADD CONSTRAINT "SprintMetric_sprintId_fkey"
  FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SprintMetric"
  ADD CONSTRAINT "SprintMetric_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
