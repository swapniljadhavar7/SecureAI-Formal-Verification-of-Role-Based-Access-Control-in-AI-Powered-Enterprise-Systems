-- What a campaign allows per day, and what the creator commits to.
ALTER TABLE "Campaign" ADD COLUMN "maxPostsPerDay" INTEGER;
ALTER TABLE "CampaignEnrollment" ADD COLUMN "plannedPostsPerDay" INTEGER;
ALTER TABLE "CampaignEnrollment" ADD COLUMN "planSetAt" TIMESTAMP(3);
