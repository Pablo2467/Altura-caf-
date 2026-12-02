BEGIN;

-- =========================================
-- 1. CODIGO QR PERMANENTE POR MESA
-- =========================================

ALTER TABLE "CafeTable"
ADD COLUMN "qrToken" TEXT;

CREATE UNIQUE INDEX "CafeTable_qrToken_key"
ON "CafeTable"("qrToken");

-- =========================================
-- 2. SESIONES TEMPORALES DE MESA
-- =========================================

CREATE TABLE "TableSession" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "secretHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "TableSession_pkey"
        PRIMARY KEY ("id"),

    CONSTRAINT "TableSession_expiration_check"
        CHECK ("expiresAt" > "createdAt"),

    CONSTRAINT "TableSession_orderId_fkey"
        FOREIGN KEY ("orderId")
        REFERENCES "Order"("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TableSession_orderId_key"
ON "TableSession"("orderId");

CREATE UNIQUE INDEX "TableSession_secretHash_key"
ON "TableSession"("secretHash");

-- =========================================
-- 3. PROTECCION CONTRA SOLICITUDES DUPLICADAS
-- =========================================

CREATE UNIQUE INDEX "ServiceTask_one_active_customer_request"
ON "ServiceTask"("orderId", "type")
WHERE "status" IN ('OPEN', 'CLAIMED')
AND "type" IN ('ATTENTION', 'REQUEST_BILL');

-- =========================================
-- 4. CIERRE AUTOMATICO DE SESIONES
-- =========================================

CREATE FUNCTION close_table_session_on_order()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW."status" IN ('PAID', 'CANCELLED')
       AND OLD."status" IS DISTINCT FROM NEW."status"
    THEN
        UPDATE "TableSession"
        SET "closedAt" = CURRENT_TIMESTAMP
        WHERE "orderId" = NEW."id"
        AND "closedAt" IS NULL;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "Order_close_table_session"
AFTER UPDATE OF "status"
ON "Order"
FOR EACH ROW
EXECUTE FUNCTION close_table_session_on_order();

COMMIT;
