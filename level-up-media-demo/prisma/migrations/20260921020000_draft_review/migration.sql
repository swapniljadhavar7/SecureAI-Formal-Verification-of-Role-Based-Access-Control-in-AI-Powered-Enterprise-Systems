-- Review before posting: a campaign says which review it runs, creators
-- share a Drive folder of drafts, each video is decided on its own.
CREATE TYPE "ReviewMode" AS ENUM ('POSTED', 'BEFORE_POSTING', 'BOTH');
CREATE TYPE "DraftStatus" AS ENUM ('PENDING', 'APPROVED', 'NEEDS_CHANGES', 'REJECTED');

ALTER TABLE "Campaign" ADD COLUMN "reviewMode" "ReviewMode" NOT NULL DEFAULT 'POSTED';

CREATE TABLE "DraftBatch" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "folderId" TEXT NOT NULL,
  "folderUrl" TEXT NOT NULL,
  "folderName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DraftBatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DraftBatch_campaignId_folderId_key" ON "DraftBatch"("campaignId", "folderId");
CREATE INDEX "DraftBatch_userId_idx" ON "DraftBatch"("userId");
ALTER TABLE "DraftBatch" ADD CONSTRAINT "DraftBatch_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DraftBatch" ADD CONSTRAINT "DraftBatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DraftVideo" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "driveFileId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sizeBytes" BIGINT,
  "durationMs" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "thumbnailUrl" TEXT,
  "driveModifiedAt" TIMESTAMP(3) NOT NULL,
  "removedAt" TIMESTAMP(3),
  "status" "DraftStatus" NOT NULL DEFAULT 'PENDING',
  "note" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DraftVideo_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DraftVideo_batchId_driveFileId_key" ON "DraftVideo"("batchId", "driveFileId");
CREATE INDEX "DraftVideo_status_idx" ON "DraftVideo"("status");
ALTER TABLE "DraftVideo" ADD CONSTRAINT "DraftVideo_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "DraftBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DraftVideo" ADD CONSTRAINT "DraftVideo_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
