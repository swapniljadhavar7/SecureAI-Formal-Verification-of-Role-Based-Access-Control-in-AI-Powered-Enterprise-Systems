ALTER TABLE "LinkedAccount" ADD COLUMN "removedAt" TIMESTAMP(3);

-- Replace the plain unique indexes with partial ones so a removed
-- (soft-deleted) row no longer blocks re-linking the same handle/platform
-- slot -- only one *active* row per combination, any number of removed ones.
DROP INDEX "LinkedAccount_platform_handle_key";
DROP INDEX "LinkedAccount_campaignId_userId_platform_key";

CREATE INDEX "LinkedAccount_platform_handle_idx" ON "LinkedAccount"("platform", "handle");
CREATE INDEX "LinkedAccount_campaignId_userId_platform_idx" ON "LinkedAccount"("campaignId", "userId", "platform");

CREATE UNIQUE INDEX "LinkedAccount_platform_handle_active_key"
  ON "LinkedAccount"("platform", "handle") WHERE "removedAt" IS NULL;
CREATE UNIQUE INDEX "LinkedAccount_campaignId_userId_platform_active_key"
  ON "LinkedAccount"("campaignId", "userId", "platform") WHERE "removedAt" IS NULL;
