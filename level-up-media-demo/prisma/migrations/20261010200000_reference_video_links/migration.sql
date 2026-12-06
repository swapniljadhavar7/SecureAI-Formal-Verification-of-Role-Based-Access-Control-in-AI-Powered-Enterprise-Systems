-- A format can be built from several inspo clips, each with its own hook.
-- The singular column stays as the first of these, because a dozen readers
-- only ever want one link and making them all handle a list to say the
-- same thing would be churn.

-- AlterTable
ALTER TABLE "DailyTask" ADD COLUMN     "referenceVideoLinks" TEXT[];

-- AlterTable
ALTER TABLE "FormatPreset" ADD COLUMN     "referenceVideoLinks" TEXT[];


-- Existing formats keep the link they have, now also in the list.
UPDATE "DailyTask" SET "referenceVideoLinks" = ARRAY["referenceVideoLink"]
  WHERE "referenceVideoLink" IS NOT NULL;
UPDATE "FormatPreset" SET "referenceVideoLinks" = ARRAY["referenceVideoLink"]
  WHERE "referenceVideoLink" IS NOT NULL;
