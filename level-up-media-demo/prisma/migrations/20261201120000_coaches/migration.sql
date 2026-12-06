-- Coaches: a COACH role, and the campaigns each coach is assigned to.
--
-- Additive: a new enum value and a new table. Nothing existing changes, and
-- no one has the role until an owner gives it.

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'COACH';

-- CreateTable
CREATE TABLE "CampaignCoach" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignCoach_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampaignCoach_userId_idx" ON "CampaignCoach"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignCoach_campaignId_userId_key" ON "CampaignCoach"("campaignId", "userId");

-- AddForeignKey
ALTER TABLE "CampaignCoach" ADD CONSTRAINT "CampaignCoach_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCoach" ADD CONSTRAINT "CampaignCoach_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

