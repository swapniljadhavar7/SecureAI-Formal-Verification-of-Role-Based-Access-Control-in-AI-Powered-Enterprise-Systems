-- CreateEnum
CREATE TYPE "IpOwnership" AS ENUM ('CREATOR_RETAINS', 'COMPANY_OWNS');

-- AlterTable
ALTER TABLE "CampaignContract" ADD COLUMN     "templateId" TEXT;

-- CreateTable
CREATE TABLE "CompanyProfile" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "legalName" TEXT NOT NULL,
    "registrationNumber" TEXT,
    "registeredAddress" TEXT NOT NULL,
    "signatoryName" TEXT NOT NULL,
    "signatoryTitle" TEXT NOT NULL,
    "noticeEmail" TEXT NOT NULL,
    "governingLaw" TEXT NOT NULL,
    "jurisdiction" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ipOwnership" "IpOwnership" NOT NULL DEFAULT 'CREATOR_RETAINS',
    "licenceExclusive" BOOLEAN NOT NULL DEFAULT false,
    "licenceMonths" INTEGER,
    "paidAdsAllowed" BOOLEAN NOT NULL DEFAULT true,
    "whitelistingAllowed" BOOLEAN NOT NULL DEFAULT false,
    "likenessAllowed" BOOLEAN NOT NULL DEFAULT true,
    "aiTrainingProhibited" BOOLEAN NOT NULL DEFAULT true,
    "retentionDays" INTEGER NOT NULL DEFAULT 90,
    "takedownHours" INTEGER NOT NULL DEFAULT 48,
    "exclusivityMonths" INTEGER,
    "nonCircumventionMonths" INTEGER,
    "confidentialityMonths" INTEGER,
    "minimumAge" INTEGER NOT NULL DEFAULT 18,
    "terminationNoticeDays" INTEGER NOT NULL DEFAULT 7,
    "disputeNegotiationDays" INTEGER NOT NULL DEFAULT 14,
    "extraClauses" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractTemplate_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CampaignContract" ADD CONSTRAINT "CampaignContract_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ContractTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

