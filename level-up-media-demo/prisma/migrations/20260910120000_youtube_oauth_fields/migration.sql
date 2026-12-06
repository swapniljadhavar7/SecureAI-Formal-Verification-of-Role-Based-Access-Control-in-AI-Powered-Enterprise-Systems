ALTER TABLE "LinkedAccount"
  ADD COLUMN "accessToken" TEXT,
  ADD COLUMN "refreshToken" TEXT,
  ADD COLUMN "tokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN "externalAccountId" TEXT,
  ADD COLUMN "uploadsPlaylistId" TEXT,
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3);
