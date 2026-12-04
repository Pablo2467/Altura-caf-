BEGIN;

ALTER TABLE "Organization"
ADD COLUMN "fallbackIcon" TEXT NOT NULL DEFAULT 'store';

ALTER TABLE "Organization"
ADD CONSTRAINT "Organization_fallbackIcon_check"
CHECK (
    "fallbackIcon" IN (
        'store',
        'coffee',
        'restaurant',
        'burger',
        'pizza',
        'bakery',
        'icecream',
        'bar'
    )
);

COMMIT;