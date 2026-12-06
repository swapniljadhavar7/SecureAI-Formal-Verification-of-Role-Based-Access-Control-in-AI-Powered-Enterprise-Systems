-- DropForeignKey
ALTER TABLE "CampaignPayoutTier" DROP CONSTRAINT "CampaignPayoutTier_campaignId_fkey";

-- AddForeignKey
ALTER TABLE "CampaignPayoutTier" ADD CONSTRAINT "CampaignPayoutTier_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
