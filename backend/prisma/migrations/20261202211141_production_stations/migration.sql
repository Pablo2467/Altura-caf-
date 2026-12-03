BEGIN;

CREATE TYPE "ProductionStatus" AS ENUM (
    'PENDING',
    'PREPARING',
    'READY'
);

ALTER TABLE "Branch"
ADD COLUMN "productionEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Order"
ADD COLUMN "productionManaged" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ProductionStation" (
    "id" SERIAL NOT NULL,
    "branchId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "nameEs" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "targetMinutes" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductionStation_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "ProductionStation_target_check"
        CHECK ("targetMinutes" BETWEEN 1 AND 180),

    CONSTRAINT "ProductionStation_branchId_fkey"
        FOREIGN KEY ("branchId")
        REFERENCES "Branch"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ProductionStation_branchId_code_key"
ON "ProductionStation"("branchId", "code");

CREATE UNIQUE INDEX "ProductionStation_id_branchId_key"
ON "ProductionStation"("id", "branchId");

CREATE TABLE "ProductionRoute" (
    "branchId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "stationId" INTEGER NOT NULL,

    CONSTRAINT "ProductionRoute_pkey"
        PRIMARY KEY ("branchId", "productId"),

    CONSTRAINT "ProductionRoute_productId_fkey"
        FOREIGN KEY ("productId")
        REFERENCES "Product"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT "ProductionRoute_stationId_branchId_fkey"
        FOREIGN KEY ("stationId", "branchId")
        REFERENCES "ProductionStation"("id", "branchId")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "ProductionRoute_stationId_branchId_idx"
ON "ProductionRoute"("stationId", "branchId");

CREATE TABLE "ProductionMember" (
    "stationId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "ProductionMember_pkey"
        PRIMARY KEY ("stationId", "userId"),

    CONSTRAINT "ProductionMember_stationId_fkey"
        FOREIGN KEY ("stationId")
        REFERENCES "ProductionStation"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT "ProductionMember_userId_fkey"
        FOREIGN KEY ("userId")
        REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ProductionMember_userId_idx"
ON "ProductionMember"("userId");

ALTER TABLE "OrderItem"
ADD COLUMN "stationId" INTEGER,
ADD COLUMN "productionStatus" "ProductionStatus",
ADD COLUMN "queuedAt" TIMESTAMP(3),
ADD COLUMN "startedAt" TIMESTAMP(3),
ADD COLUMN "readyAt" TIMESTAMP(3),
ADD COLUMN "startedById" INTEGER,
ADD COLUMN "readyById" INTEGER,
ADD COLUMN "targetMinutes" INTEGER;

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_stationId_fkey"
FOREIGN KEY ("stationId")
REFERENCES "ProductionStation"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_startedById_fkey"
FOREIGN KEY ("startedById")
REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_readyById_fkey"
FOREIGN KEY ("readyById")
REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "OrderItem_stationId_productionStatus_idx"
ON "OrderItem"("stationId", "productionStatus");

CREATE INDEX "OrderItem_startedById_idx"
ON "OrderItem"("startedById");

CREATE INDEX "OrderItem_readyById_idx"
ON "OrderItem"("readyById");

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_production_state_check"
CHECK (
    (
        "productionStatus" IS NULL
        AND "stationId" IS NULL
        AND "queuedAt" IS NULL
        AND "startedAt" IS NULL
        AND "readyAt" IS NULL
        AND "startedById" IS NULL
        AND "readyById" IS NULL
        AND "targetMinutes" IS NULL
    )
    OR
    (
        "productionStatus" IS NOT NULL
        AND "stationId" IS NOT NULL
        AND "queuedAt" IS NOT NULL
        AND "targetMinutes" IS NOT NULL
        AND "targetMinutes" BETWEEN 1 AND 180
        AND (
            (
                "productionStatus" = 'PENDING'
                AND "startedAt" IS NULL
                AND "readyAt" IS NULL
                AND "startedById" IS NULL
                AND "readyById" IS NULL
            )
            OR
            (
                "productionStatus" = 'PREPARING'
                AND "startedAt" IS NOT NULL
                AND "startedAt" >= "queuedAt"
                AND "startedById" IS NOT NULL
                AND "readyAt" IS NULL
                AND "readyById" IS NULL
            )
            OR
            (
                "productionStatus" = 'READY'
                AND "startedAt" IS NOT NULL
                AND "startedById" IS NOT NULL
                AND "readyAt" IS NOT NULL
                AND "readyById" IS NOT NULL
                AND "startedAt" >= "queuedAt"
                AND "readyAt" >= "startedAt"
            )
        )
    )
);

-- Evitar conservar permisos de estaciones
-- cuando cambia la sede o el rol del empleado.

CREATE FUNCTION clear_production_memberships()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW."branchId" IS DISTINCT FROM OLD."branchId"
       OR NEW."role" IS DISTINCT FROM OLD."role"
    THEN
        DELETE FROM "ProductionMember"
        WHERE "userId" = NEW."id";
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "User_clear_production_memberships"
AFTER UPDATE OF "branchId", "role"
ON "User"
FOR EACH ROW
EXECUTE FUNCTION clear_production_memberships();

COMMIT;
