-- The workflow planner's spine: a video becomes a row.
--
-- Entirely additive. Deal.batchRemaining stays for now and is removed in
-- the step that actually fills PlannedVideo, because dropping it here
-- would leave inventory reading zero with nothing yet able to fill it.

-- CreateEnum
CREATE TYPE "VideoStage" AS ENUM ('SCRIPTED', 'RECORDED', 'EDITING', 'APPROVED', 'POSTED');

-- CreateEnum
CREATE TYPE "QuotaCycle" AS ENUM ('CALENDAR_MONTH', 'ROLLING_30');

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "hookSwapsCountAsNew" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxVideosPerWeek" INTEGER,
ADD COLUMN     "minHoursBetweenPosts" INTEGER,
ADD COLUMN     "minVideosPerWeek" INTEGER,
ADD COLUMN     "quotaCycle" "QuotaCycle" NOT NULL DEFAULT 'CALENDAR_MONTH',
ADD COLUMN     "weekStartDay" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "hookSwapsCountAsNew" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxVideosPerWeek" INTEGER,
ADD COLUMN     "minHoursBetweenPosts" INTEGER,
ADD COLUMN     "minVideosPerWeek" INTEGER,
ADD COLUMN     "quotaCycle" "QuotaCycle" NOT NULL DEFAULT 'CALENDAR_MONTH',
ADD COLUMN     "requiredVideosPerMonth" INTEGER,
ADD COLUMN     "safetyDays" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "weekStartDay" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "StudioPost" ADD COLUMN     "plannedVideoId" TEXT;

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "plannedVideoId" TEXT;

-- CreateTable
CREATE TABLE "PlannedVideo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "taskId" TEXT,
    "batchId" TEXT,
    "clipIndex" INTEGER,
    "textHook" TEXT,
    "plugId" TEXT,
    "caption" TEXT NOT NULL,
    "marker" TEXT NOT NULL,
    "captionKey" TEXT NOT NULL,
    "stage" "VideoStage" NOT NULL DEFAULT 'SCRIPTED',
    "approvedAt" TIMESTAMP(3),
    "postedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlannedVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "dayKinds" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeekPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlannedVideo_dealId_stage_idx" ON "PlannedVideo"("dealId", "stage");

-- CreateIndex
CREATE INDEX "PlannedVideo_userId_captionKey_idx" ON "PlannedVideo"("userId", "captionKey");

-- CreateIndex
CREATE INDEX "PlannedVideo_taskId_idx" ON "PlannedVideo"("taskId");

-- CreateIndex
CREATE INDEX "PlannedVideo_batchId_idx" ON "PlannedVideo"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "PlannedVideo_userId_marker_key" ON "PlannedVideo"("userId", "marker");

-- CreateIndex
CREATE INDEX "WeekPlan_userId_idx" ON "WeekPlan"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WeekPlan_userId_weekStart_key" ON "WeekPlan"("userId", "weekStart");

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_plannedVideoId_fkey" FOREIGN KEY ("plannedVideoId") REFERENCES "PlannedVideo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioPost" ADD CONSTRAINT "StudioPost_plannedVideoId_fkey" FOREIGN KEY ("plannedVideoId") REFERENCES "PlannedVideo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedVideo" ADD CONSTRAINT "PlannedVideo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedVideo" ADD CONSTRAINT "PlannedVideo_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedVideo" ADD CONSTRAINT "PlannedVideo_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DailyTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedVideo" ADD CONSTRAINT "PlannedVideo_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProductionBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekPlan" ADD CONSTRAINT "WeekPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

