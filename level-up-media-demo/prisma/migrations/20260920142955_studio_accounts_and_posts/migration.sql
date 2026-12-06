-- CreateTable
CREATE TABLE "StudioAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "handle" TEXT NOT NULL,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudioPost" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "thumbnailUrl" TEXT,
    "views" INTEGER NOT NULL,
    "likes" INTEGER,
    "dealId" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudioAccount_userId_idx" ON "StudioAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudioAccount_userId_platform_handle_key" ON "StudioAccount"("userId", "platform", "handle");

-- CreateIndex
CREATE INDEX "StudioPost_accountId_postedAt_idx" ON "StudioPost"("accountId", "postedAt");

-- CreateIndex
CREATE INDEX "StudioPost_dealId_idx" ON "StudioPost"("dealId");

-- CreateIndex
CREATE UNIQUE INDEX "StudioPost_accountId_externalId_key" ON "StudioPost"("accountId", "externalId");

-- AddForeignKey
ALTER TABLE "StudioAccount" ADD CONSTRAINT "StudioAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioPost" ADD CONSTRAINT "StudioPost_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "StudioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioPost" ADD CONSTRAINT "StudioPost_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
