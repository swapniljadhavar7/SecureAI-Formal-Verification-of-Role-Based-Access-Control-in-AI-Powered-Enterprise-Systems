-- AlterTable
ALTER TABLE "ReferenceCreator" ADD COLUMN     "lastSyncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ReferencePost" (
    "id" TEXT NOT NULL,
    "referenceCreatorId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "thumbnailUrl" TEXT,
    "views" INTEGER NOT NULL,
    "likes" INTEGER,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferencePost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReferencePost_referenceCreatorId_postedAt_idx" ON "ReferencePost"("referenceCreatorId", "postedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReferencePost_referenceCreatorId_externalId_key" ON "ReferencePost"("referenceCreatorId", "externalId");

-- AddForeignKey
ALTER TABLE "ReferencePost" ADD CONSTRAINT "ReferencePost_referenceCreatorId_fkey" FOREIGN KEY ("referenceCreatorId") REFERENCES "ReferenceCreator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
