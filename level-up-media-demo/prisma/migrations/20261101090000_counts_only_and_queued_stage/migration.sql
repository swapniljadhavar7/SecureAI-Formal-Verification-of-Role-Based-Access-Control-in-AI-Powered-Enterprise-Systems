-- AlterEnum
ALTER TYPE "VideoStage" ADD VALUE 'QUEUED';

-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "countsOnly" BOOLEAN;

-- AlterTable
ALTER TABLE "PlannedVideo" ADD COLUMN     "queuedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "studioCountsOnly" BOOLEAN NOT NULL DEFAULT false;

