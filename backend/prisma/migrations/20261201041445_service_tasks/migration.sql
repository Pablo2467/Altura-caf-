-- CreateEnum
CREATE TYPE "ServiceTaskType" AS ENUM ('ATTENTION', 'DELIVER_ORDER', 'REQUEST_BILL', 'CLEAN_TABLE');

-- CreateEnum
CREATE TYPE "ServiceTaskStatus" AS ENUM ('OPEN', 'CLAIMED', 'DONE', 'CANCELLED');

-- AlterEnum
ALTER TYPE "TableStatus" ADD VALUE 'CLEANING';

-- CreateTable
CREATE TABLE "ServiceTask" (
    "id" SERIAL NOT NULL,
    "type" "ServiceTaskType" NOT NULL,
    "status" "ServiceTaskStatus" NOT NULL DEFAULT 'OPEN',
    "orderId" INTEGER NOT NULL,
    "createdById" INTEGER,
    "assignedToId" INTEGER,
    "finishedById" INTEGER,
    "activeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceTask_activeKey_key" ON "ServiceTask"("activeKey");

-- CreateIndex
CREATE INDEX "ServiceTask_orderId_type_status_idx" ON "ServiceTask"("orderId", "type", "status");

-- CreateIndex
CREATE INDEX "ServiceTask_status_createdAt_idx" ON "ServiceTask"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceTask_assignedToId_status_idx" ON "ServiceTask"("assignedToId", "status");

-- AddForeignKey
ALTER TABLE "ServiceTask" ADD CONSTRAINT "ServiceTask_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceTask" ADD CONSTRAINT "ServiceTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceTask" ADD CONSTRAINT "ServiceTask_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceTask" ADD CONSTRAINT "ServiceTask_finishedById_fkey" FOREIGN KEY ("finishedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "ServiceTask" (
    "type",
    "status",
    "orderId",
    "activeKey",
    "createdAt",
    "updatedAt"
)
SELECT
    'DELIVER_ORDER'::"ServiceTaskType",
    'OPEN'::"ServiceTaskStatus",
    o."id",
    o."id"::text || ':DELIVER_ORDER',
    o."updatedAt",
    CURRENT_TIMESTAMP
FROM "Order" o
WHERE o."status" = 'READY'
ON CONFLICT ("activeKey") DO NOTHING;