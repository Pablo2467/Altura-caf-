BEGIN;

-- ==========================================
-- KODELIA CLOUD: ORGANIZATION FOUNDATION
-- ==========================================

CREATE TABLE "Organization" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#e5b577',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "Organization_singleton_phase_7_1"
        CHECK ("id" = 1),

    CONSTRAINT "Organization_primaryColor_check"
        CHECK ("primaryColor" ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE UNIQUE INDEX "Organization_slug_key"
ON "Organization"("slug");

-- Primera empresa: datos existentes.

INSERT INTO "Organization" (
    "slug",
    "name",
    "primaryColor",
    "active",
    "createdAt",
    "updatedAt"
)
VALUES (
    'altura-cafe',
    'Altura Café',
    '#e5b577',
    true,
    NOW() AT TIME ZONE 'UTC',
    NOW() AT TIME ZONE 'UTC'
);

-- ==========================================
-- VINCULAR DATOS EXISTENTES
-- ==========================================

ALTER TABLE "Branch"
ADD COLUMN "organizationId" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "User"
ADD COLUMN "organizationId" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "Category"
ADD COLUMN "organizationId" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "Product"
ADD COLUMN "organizationId" INTEGER NOT NULL DEFAULT 1;

-- ==========================================
-- INTEGRIDAD REFERENCIAL
-- ==========================================

ALTER TABLE "Branch"
ADD CONSTRAINT "Branch_organizationId_fkey"
FOREIGN KEY ("organizationId")
REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "User"
ADD CONSTRAINT "User_organizationId_fkey"
FOREIGN KEY ("organizationId")
REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Category"
ADD CONSTRAINT "Category_organizationId_fkey"
FOREIGN KEY ("organizationId")
REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Product"
ADD CONSTRAINT "Product_organizationId_fkey"
FOREIGN KEY ("organizationId")
REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- ==========================================
-- INDICES EMPRESARIALES
-- ==========================================

CREATE INDEX "Branch_organizationId_idx"
ON "Branch"("organizationId");

CREATE INDEX "User_organizationId_idx"
ON "User"("organizationId");

CREATE INDEX "Category_organizationId_idx"
ON "Category"("organizationId");

CREATE INDEX "Product_organizationId_idx"
ON "Product"("organizationId");

COMMIT;
