-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "creatorsWantedMax" INTEGER,
ADD COLUMN     "creatorsWantedMin" INTEGER,
ADD COLUMN     "logoUrl" TEXT,
ADD COLUMN     "maxApplicants" INTEGER,
ADD COLUMN     "targetAgeMax" INTEGER,
ADD COLUMN     "targetAgeMin" INTEGER,
ADD COLUMN     "targetGender" TEXT,
ADD COLUMN     "targetLocations" TEXT[],
ADD COLUMN     "targetNiches" TEXT[],
ADD COLUMN     "websiteUrl" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "niches" TEXT[];

-- CreateTable
CREATE TABLE "CampaignSocialLink" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "CampaignSocialLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignContentExample" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "CampaignContentExample_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CampaignSocialLink" ADD CONSTRAINT "CampaignSocialLink_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignContentExample" ADD CONSTRAINT "CampaignContentExample_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

