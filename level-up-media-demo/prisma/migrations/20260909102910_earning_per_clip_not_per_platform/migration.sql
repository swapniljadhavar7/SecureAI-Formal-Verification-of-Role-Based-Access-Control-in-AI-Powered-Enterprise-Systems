-- Pay is now per unique video (clip group), not per platform submission --
-- Earning moves from a 1:1 with Submission to a 1:1 with clipGroupId.
--
-- Existing data: collapse each clip group's duplicate per-platform Earning
-- rows down to one, summing their view counts. amountCents is reset to 0
-- here (it was computed under the old, incorrect per-platform-adds-up
-- logic) and is recomputed correctly by application code right after this
-- migration runs.

-- Add the new columns nullable first so they can be backfilled.
ALTER TABLE "Earning" ADD COLUMN     "clipGroupId" TEXT;
ALTER TABLE "Earning" ADD COLUMN     "submittedAt" TIMESTAMP(3);

UPDATE "Earning" e
SET "clipGroupId" = s."clipGroupId",
    "submittedAt" = s."submittedAt"
FROM "Submission" s
WHERE e."submissionId" = s.id;

-- Roll each clip group's per-platform rows into the row with the lowest id,
-- summing views onto it.
WITH ranked AS (
  SELECT id, "clipGroupId",
         ROW_NUMBER() OVER (PARTITION BY "clipGroupId" ORDER BY id) AS rn,
         SUM("viewsCounted") OVER (PARTITION BY "clipGroupId") AS total_views
  FROM "Earning"
)
UPDATE "Earning" e
SET "viewsCounted" = r.total_views,
    "amountCents" = 0
FROM ranked r
WHERE e.id = r.id AND r.rn = 1;

DELETE FROM "Earning" e
USING (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY "clipGroupId" ORDER BY id) AS rn
  FROM "Earning"
) r
WHERE e.id = r.id AND r.rn > 1;

ALTER TABLE "Earning" ALTER COLUMN "clipGroupId" SET NOT NULL;
ALTER TABLE "Earning" ALTER COLUMN "submittedAt" SET NOT NULL;

-- DropForeignKey
ALTER TABLE "Earning" DROP CONSTRAINT "Earning_submissionId_fkey";

-- DropIndex
DROP INDEX "Earning_submissionId_key";

-- AlterTable
ALTER TABLE "Earning" DROP COLUMN "submissionId";

-- CreateIndex
CREATE UNIQUE INDEX "Earning_clipGroupId_key" ON "Earning"("clipGroupId");
