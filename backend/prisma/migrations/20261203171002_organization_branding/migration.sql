BEGIN;

ALTER TABLE "Organization"
ADD COLUMN "sloganEs" TEXT,
ADD COLUMN "sloganEn" TEXT;

ALTER TABLE "Organization"
ADD CONSTRAINT "Organization_sloganEs_length"
CHECK (
    "sloganEs" IS NULL
    OR char_length("sloganEs") <= 160
);

ALTER TABLE "Organization"
ADD CONSTRAINT "Organization_sloganEn_length"
CHECK (
    "sloganEn" IS NULL
    OR char_length("sloganEn") <= 160
);

COMMIT;