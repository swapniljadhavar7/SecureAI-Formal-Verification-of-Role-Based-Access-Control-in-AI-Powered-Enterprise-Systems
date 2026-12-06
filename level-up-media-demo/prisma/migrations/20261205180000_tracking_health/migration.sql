-- Tracking health: noticing when a linked account stops updating.
-- See src/lib/sync-health.ts.
ALTER TYPE "NotifType" ADD VALUE 'TRACKING_STUCK';
ALTER TYPE "NotifType" ADD VALUE 'TRACKING_FIXED';

ALTER TABLE "LinkedAccount" ADD COLUMN "syncFailingSince" TIMESTAMP(3),
ADD COLUMN "syncFailures" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastSyncError" TEXT,
ADD COLUMN "syncAlertedAt" TIMESTAMP(3);
