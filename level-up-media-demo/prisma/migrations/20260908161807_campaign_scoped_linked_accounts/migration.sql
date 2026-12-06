-- Linked accounts become campaign-scoped: a creator on multiple campaigns
-- now runs a dedicated account per campaign per platform, instead of one
-- shared pool of accounts reused across every campaign.
--
-- The only existing row has zero submissions attached (it's a manual test
-- account), so there's no history to preserve or migrate -- it's cleared
-- rather than guessing which campaign it should now belong to.
DELETE FROM "LinkedAccount";

-- AlterTable
ALTER TABLE "LinkedAccount" ADD COLUMN     "campaignId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "LinkedAccount_campaignId_userId_platform_key" ON "LinkedAccount"("campaignId", "userId", "platform");

-- AddForeignKey
ALTER TABLE "LinkedAccount" ADD CONSTRAINT "LinkedAccount_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
