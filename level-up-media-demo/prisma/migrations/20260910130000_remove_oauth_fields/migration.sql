ALTER TABLE "LinkedAccount"
  DROP COLUMN "accessToken",
  DROP COLUMN "refreshToken",
  DROP COLUMN "tokenExpiresAt",
  DROP COLUMN "externalAccountId",
  DROP COLUMN "uploadsPlaylistId";

ALTER TABLE "Submission" ADD COLUMN "thumbnailUrl" TEXT;
