BEGIN;

ALTER TABLE "User"
ADD COLUMN "archivedAt" TIMESTAMP(3);

ALTER TABLE "User"
ADD CONSTRAINT "User_archived_inactive_check"
CHECK ("archivedAt" IS NULL OR "active" = false);

ALTER TABLE "ServiceTask"
DROP CONSTRAINT "ServiceTask_assignedToId_fkey",
ADD CONSTRAINT "ServiceTask_assignedToId_fkey"
FOREIGN KEY ("assignedToId")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "ServiceTask"
DROP CONSTRAINT "ServiceTask_createdById_fkey",
ADD CONSTRAINT "ServiceTask_createdById_fkey"
FOREIGN KEY ("createdById")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "ServiceTask"
DROP CONSTRAINT "ServiceTask_finishedById_fkey",
ADD CONSTRAINT "ServiceTask_finishedById_fkey"
FOREIGN KEY ("finishedById")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

COMMIT;
