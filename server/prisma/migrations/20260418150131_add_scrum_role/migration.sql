-- CreateEnum
CREATE TYPE "ScrumRole" AS ENUM ('SCRUM_MASTER', 'PRODUCT_OWNER', 'DEVELOPER', 'VIEWER');

-- AlterTable
ALTER TABLE "ProjectMember" ADD COLUMN     "scrumRole" "ScrumRole";

-- Populate scrumRole from existing role values (per D-09)
UPDATE "ProjectMember"
SET "scrumRole" = CASE
  WHEN role = 'OWNER'  THEN 'SCRUM_MASTER'::"ScrumRole"
  WHEN role = 'ADMIN'  THEN 'PRODUCT_OWNER'::"ScrumRole"
  WHEN role = 'MEMBER' THEN 'DEVELOPER'::"ScrumRole"
  WHEN role = 'VIEWER' THEN 'VIEWER'::"ScrumRole"
  ELSE 'DEVELOPER'::"ScrumRole"
END;
