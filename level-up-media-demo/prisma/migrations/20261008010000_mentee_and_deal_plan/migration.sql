-- Mentorship as a toggle on top of the role, and when a Studio deal's
-- daily plan was last set.
ALTER TABLE "User" ADD COLUMN "isMentee" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Deal" ADD COLUMN "dailyPlanSetAt" TIMESTAMP(3);

-- Everyone who already has a StudentProfile is already a mentee; keep
-- their Studio access exactly as it was.
UPDATE "User" SET "isMentee" = true
WHERE "id" IN (SELECT "userId" FROM "StudentProfile");

-- Existing deals have been running to their current plan since they were
-- made, so that is where their calendar starts.
UPDATE "Deal" SET "dailyPlanSetAt" = "createdAt" WHERE "dailyPostingLimit" IS NOT NULL;
