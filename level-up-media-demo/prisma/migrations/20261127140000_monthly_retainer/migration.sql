-- AlterEnum
ALTER TYPE "PayModel" ADD VALUE 'MONTHLY';

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "monthlyRetainerCents" INTEGER;

-- AlterTable
ALTER TABLE "CampaignOffer" ADD COLUMN     "monthlyRetainerCents" INTEGER;

-- AlterTable
ALTER TABLE "CampaignTrial" ADD COLUMN     "monthlyRetainerCents" INTEGER;

