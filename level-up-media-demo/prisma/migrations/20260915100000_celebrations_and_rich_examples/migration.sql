-- CreateEnum
CREATE TYPE "ExampleKind" AS ENUM ('LINK', 'UPLOAD');

-- AlterTable: approvals that happened before the celebration existed are
-- treated as already seen, so nobody gets a pile of popups on first load.
ALTER TABLE "CampaignEnrollment" ADD COLUMN "celebratedAt" TIMESTAMP(3);
UPDATE "CampaignEnrollment" SET "celebratedAt" = COALESCE("decidedAt", "appliedAt") WHERE "status" = 'APPROVED';

-- AlterTable
ALTER TABLE "CampaignContentExample"
  ADD COLUMN "kind" "ExampleKind" NOT NULL DEFAULT 'LINK',
  ADD COLUMN "platform" "Platform",
  ADD COLUMN "title" TEXT,
  ADD COLUMN "thumbnailUrl" TEXT,
  ADD COLUMN "embedUrl" TEXT,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
