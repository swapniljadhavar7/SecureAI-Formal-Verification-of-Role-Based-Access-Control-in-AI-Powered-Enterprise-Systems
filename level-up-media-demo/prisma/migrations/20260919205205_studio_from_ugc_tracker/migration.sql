-- CreateEnum
CREATE TYPE "DealPayModel" AS ENUM ('PER_VIDEO', 'CPM', 'BOTH');

-- CreateEnum
CREATE TYPE "CardSection" AS ENUM ('PENDING', 'CURRENT_FOCUS', 'DONE');

-- CreateEnum
CREATE TYPE "ProductionStage" AS ENUM ('EDITING', 'AWAITING_APPROVAL', 'APPROVED');

-- CreateEnum
CREATE TYPE "ScheduleDayKind" AS ENUM ('RECORDING', 'SCRIPTING', 'CHILL');

-- CreateEnum
CREATE TYPE "HookMode" AS ENUM ('EXPLICIT', 'SAME_AS_REFERENCE', 'NONE');

-- CreateEnum
CREATE TYPE "SpeedMode" AS ENUM ('MATCH_REFERENCE_BOTH', 'MATCH_SPEED_ONLY', 'ORIGINAL');

-- CreateEnum
CREATE TYPE "MusicMode" AS ENUM ('NONE', 'SAME_AS_REFERENCE', 'CUSTOM');

-- AlterEnum
ALTER TYPE "Platform" ADD VALUE 'SNAPCHAT';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'EDITOR';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "discordHandle" TEXT,
ADD COLUMN     "driveFolderUrl" TEXT,
ADD COLUMN     "editPostDays" INTEGER[],
ADD COLUMN     "monthlyIncomeGoalCents" INTEGER,
ADD COLUMN     "socialHandles" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "tourCompletedAt" TIMESTAMP(3),
ADD COLUMN     "weeklySchedule" JSONB NOT NULL DEFAULT '{}',
ALTER COLUMN "viralVideoUrls" DROP DEFAULT,
ALTER COLUMN "topAccountUrls" DROP DEFAULT;

-- CreateTable
CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT,
    "name" TEXT NOT NULL,
    "payModel" "DealPayModel" NOT NULL DEFAULT 'PER_VIDEO',
    "basePayPerVideoCents" INTEGER,
    "cpmRateCents" INTEGER,
    "cpmCapPerVideoCents" INTEGER,
    "dailyPostingLimit" INTEGER,
    "platforms" "Platform"[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "logoUrl" TEXT,
    "minViewsForPay" INTEGER,
    "batchRemaining" INTEGER NOT NULL DEFAULT 0,
    "lastPostConfirmedAt" TIMESTAMP(3),
    "postedTodayCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "payModel" "DealPayModel" NOT NULL DEFAULT 'PER_VIDEO',
    "basePayPerVideoCents" INTEGER,
    "cpmRateCents" INTEGER,
    "cpmCapPerVideoCents" INTEGER,
    "dailyPostingLimit" INTEGER,
    "platforms" "Platform"[],
    "minViewsForPay" INTEGER,
    "logoUrl" TEXT,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plug" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "everRecorded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferenceCreator" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT,
    "name" TEXT NOT NULL,
    "handle" TEXT,
    "platform" "Platform",
    "profileUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferenceCreator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT,
    "section" "CardSection" NOT NULL DEFAULT 'PENDING',
    "position" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyTask" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "isImportant" BOOLEAN NOT NULL DEFAULT false,
    "position" DOUBLE PRECISION NOT NULL,
    "isFormatTask" BOOLEAN NOT NULL DEFAULT false,
    "formatLabel" TEXT,
    "plannedRawClips" INTEGER,
    "plannedTextHooks" TEXT[],
    "isRecorded" BOOLEAN NOT NULL DEFAULT false,
    "rawClipsConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "actualRawClips" INTEGER,
    "actualTextHookCount" INTEGER,
    "actualPlugCount" INTEGER,
    "reuseAcrossClips" BOOLEAN NOT NULL DEFAULT false,
    "referenceVideoLink" TEXT,
    "hookMode" "HookMode" NOT NULL DEFAULT 'EXPLICIT',
    "speedMode" "SpeedMode" NOT NULL DEFAULT 'MATCH_REFERENCE_BOTH',
    "musicMode" "MusicMode" NOT NULL DEFAULT 'NONE',
    "customMusic" TEXT,
    "captionFont" TEXT NOT NULL DEFAULT 'Classic Capcut',
    "captionWordCount" TEXT NOT NULL DEFAULT '2-3 words per line',
    "captionPlacement" TEXT NOT NULL DEFAULT 'Under the chin',
    "editingExtraInstructions" TEXT,
    "editingReferenceConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskPlug" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "plugId" TEXT NOT NULL,
    "recorded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskPlug_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionBatch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "taskId" TEXT,
    "label" TEXT,
    "recordedCount" INTEGER NOT NULL,
    "rawClipsRecorded" INTEGER,
    "stage" "ProductionStage" NOT NULL DEFAULT 'EDITING',
    "editedCount" INTEGER,
    "editingDoneAt" TIMESTAMP(3),
    "editorConfirmedCount" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "claimedByEditorId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "editedFilesUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductionBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormatPreset" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "videoType" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "rawClips" INTEGER NOT NULL DEFAULT 0,
    "textHooks" TEXT[],
    "plugIds" TEXT[],
    "referenceVideoLink" TEXT,
    "reuseAcrossClips" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormatPreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyEarning" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "qualifyingVideos" INTEGER NOT NULL,
    "payPerVideoCents" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyEarning_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Deal_userId_idx" ON "Deal"("userId");

-- CreateIndex
CREATE INDEX "Deal_campaignId_idx" ON "Deal"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "Deal_userId_name_key" ON "Deal"("userId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DealTemplate_name_key" ON "DealTemplate"("name");

-- CreateIndex
CREATE INDEX "Plug_dealId_idx" ON "Plug"("dealId");

-- CreateIndex
CREATE INDEX "Plug_userId_idx" ON "Plug"("userId");

-- CreateIndex
CREATE INDEX "ReferenceCreator_dealId_idx" ON "ReferenceCreator"("dealId");

-- CreateIndex
CREATE INDEX "ReferenceCreator_userId_idx" ON "ReferenceCreator"("userId");

-- CreateIndex
CREATE INDEX "TaskCard_dealId_idx" ON "TaskCard"("dealId");

-- CreateIndex
CREATE INDEX "TaskCard_section_idx" ON "TaskCard"("section");

-- CreateIndex
CREATE INDEX "TaskCard_userId_idx" ON "TaskCard"("userId");

-- CreateIndex
CREATE INDEX "DailyTask_cardId_idx" ON "DailyTask"("cardId");

-- CreateIndex
CREATE INDEX "TaskPlug_taskId_idx" ON "TaskPlug"("taskId");

-- CreateIndex
CREATE INDEX "TaskPlug_plugId_idx" ON "TaskPlug"("plugId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskPlug_taskId_plugId_key" ON "TaskPlug"("taskId", "plugId");

-- CreateIndex
CREATE INDEX "ProductionBatch_dealId_idx" ON "ProductionBatch"("dealId");

-- CreateIndex
CREATE INDEX "ProductionBatch_stage_idx" ON "ProductionBatch"("stage");

-- CreateIndex
CREATE INDEX "ProductionBatch_userId_idx" ON "ProductionBatch"("userId");

-- CreateIndex
CREATE INDEX "ProductionBatch_claimedByEditorId_idx" ON "ProductionBatch"("claimedByEditorId");

-- CreateIndex
CREATE INDEX "FormatPreset_dealId_idx" ON "FormatPreset"("dealId");

-- CreateIndex
CREATE INDEX "FormatPreset_videoType_idx" ON "FormatPreset"("videoType");

-- CreateIndex
CREATE INDEX "FormatPreset_userId_idx" ON "FormatPreset"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "FormatPreset_dealId_videoType_label_key" ON "FormatPreset"("dealId", "videoType", "label");

-- CreateIndex
CREATE INDEX "WeeklyEarning_dealId_idx" ON "WeeklyEarning"("dealId");

-- CreateIndex
CREATE INDEX "WeeklyEarning_userId_idx" ON "WeeklyEarning"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyEarning_dealId_weekStart_key" ON "WeeklyEarning"("dealId", "weekStart");

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plug" ADD CONSTRAINT "Plug_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Plug" ADD CONSTRAINT "Plug_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceCreator" ADD CONSTRAINT "ReferenceCreator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferenceCreator" ADD CONSTRAINT "ReferenceCreator_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCard" ADD CONSTRAINT "TaskCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCard" ADD CONSTRAINT "TaskCard_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyTask" ADD CONSTRAINT "DailyTask_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "TaskCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskPlug" ADD CONSTRAINT "TaskPlug_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DailyTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskPlug" ADD CONSTRAINT "TaskPlug_plugId_fkey" FOREIGN KEY ("plugId") REFERENCES "Plug"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DailyTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_claimedByEditorId_fkey" FOREIGN KEY ("claimedByEditorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormatPreset" ADD CONSTRAINT "FormatPreset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormatPreset" ADD CONSTRAINT "FormatPreset_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyEarning" ADD CONSTRAINT "WeeklyEarning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyEarning" ADD CONSTRAINT "WeeklyEarning_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
