-- Posting reminders: a nudge for approved creators who've gone quiet.
-- See src/lib/posting-reminders.ts.
ALTER TYPE "NotifType" ADD VALUE 'POSTING_REMINDER';

ALTER TABLE "CampaignEnrollment" ADD COLUMN "postReminderAt" TIMESTAMP(3),
ADD COLUMN "postReminderCount" INTEGER NOT NULL DEFAULT 0;
