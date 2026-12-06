-- CreateEnum
CREATE TYPE "TrialState" AS ENUM ('NONE', 'IN_TRIAL', 'PENDING_REVIEW', 'PASSED', 'FAILED');

-- CreateEnum
CREATE TYPE "ContractKind" AS ENUM ('TRIAL', 'STANDARD');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PayModel" ADD VALUE 'BASE_ONLY';
ALTER TYPE "PayModel" ADD VALUE 'BASE_PLUS_CPM';

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "basePayCents" INTEGER;

-- AlterTable
ALTER TABLE "CampaignEnrollment" ADD COLUMN     "offerId" TEXT,
ADD COLUMN     "trialDecidedAt" TIMESTAMP(3),
ADD COLUMN     "trialDecidedByUserId" TEXT,
ADD COLUMN     "trialDecisionNote" TEXT,
ADD COLUMN     "trialEndsAt" TIMESTAMP(3),
ADD COLUMN     "trialStartedAt" TIMESTAMP(3),
ADD COLUMN     "trialState" "TrialState" NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE "CampaignOffer" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "payModel" "PayModel" NOT NULL DEFAULT 'CPM_LINEAR',
    "cpmCents" INTEGER,
    "basePayCents" INTEGER,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignOfferTier" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "minViews" INTEGER NOT NULL,
    "payoutCents" INTEGER NOT NULL,

    CONSTRAINT "CampaignOfferTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignTrial" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "maxDays" INTEGER,
    "maxVideos" INTEGER,
    "requiredVideos" INTEGER NOT NULL DEFAULT 1,
    "requiredViews" INTEGER NOT NULL DEFAULT 0,
    "requiredPlatforms" "Platform"[],
    "payModel" "PayModel" NOT NULL DEFAULT 'CPM_LINEAR',
    "cpmCents" INTEGER,
    "basePayCents" INTEGER,
    "passToOfferId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignTrial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignTrialTier" (
    "id" TEXT NOT NULL,
    "trialId" TEXT NOT NULL,
    "minViews" INTEGER NOT NULL,
    "payoutCents" INTEGER NOT NULL,

    CONSTRAINT "CampaignTrialTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignContract" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "kind" "ContractKind" NOT NULL,
    "offerId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractSignature" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contractVersion" INTEGER NOT NULL,
    "signaturePath" TEXT NOT NULL,
    "typedName" TEXT NOT NULL,
    "termsSnapshot" JSONB NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "ContractSignature_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampaignOffer_campaignId_idx" ON "CampaignOffer"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignOffer_campaignId_rank_key" ON "CampaignOffer"("campaignId", "rank");

-- CreateIndex
CREATE INDEX "CampaignOfferTier_offerId_idx" ON "CampaignOfferTier"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignTrial_campaignId_key" ON "CampaignTrial"("campaignId");

-- CreateIndex
CREATE INDEX "CampaignTrialTier_trialId_idx" ON "CampaignTrialTier"("trialId");

-- CreateIndex
CREATE INDEX "CampaignContract_campaignId_kind_idx" ON "CampaignContract"("campaignId", "kind");

-- CreateIndex
CREATE INDEX "ContractSignature_userId_idx" ON "ContractSignature"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ContractSignature_contractId_userId_contractVersion_key" ON "ContractSignature"("contractId", "userId", "contractVersion");

-- CreateIndex
CREATE INDEX "CampaignEnrollment_offerId_idx" ON "CampaignEnrollment"("offerId");

-- AddForeignKey
ALTER TABLE "CampaignOffer" ADD CONSTRAINT "CampaignOffer_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignOfferTier" ADD CONSTRAINT "CampaignOfferTier_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "CampaignOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTrial" ADD CONSTRAINT "CampaignTrial_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTrialTier" ADD CONSTRAINT "CampaignTrialTier_trialId_fkey" FOREIGN KEY ("trialId") REFERENCES "CampaignTrial"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignContract" ADD CONSTRAINT "CampaignContract_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignContract" ADD CONSTRAINT "CampaignContract_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "CampaignOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSignature" ADD CONSTRAINT "ContractSignature_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "CampaignContract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSignature" ADD CONSTRAINT "ContractSignature_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignEnrollment" ADD CONSTRAINT "CampaignEnrollment_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "CampaignOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

