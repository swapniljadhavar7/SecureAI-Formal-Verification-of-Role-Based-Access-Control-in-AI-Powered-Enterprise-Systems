-- The caption a format's videos are posted under, before each one's
-- marker is appended. One per format, not one per video.

-- AlterTable
ALTER TABLE "DailyTask" ADD COLUMN     "baseCaption" TEXT;

