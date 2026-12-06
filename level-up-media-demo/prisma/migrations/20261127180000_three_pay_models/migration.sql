-- Three pay models, not five.
--
-- TIERED and MONTHLY are gone. A campaign now pays per thousand views
-- (CPM_LINEAR), a guaranteed amount per video with view bonuses
-- (BASE_ONLY), or both (BASE_PLUS_CPM). "Monthly retainer" was never a
-- fourth shape -- it is what all three already are, a deal that repeats
-- each month -- so its column goes and the monthly figure is derived from
-- the rate and the campaign's own maxVideosPerMonth instead.
--
-- The data moves first, inside the old enum, so the cast at the bottom has
-- nothing left to choke on.
--
-- Proven against the real database before it was applied: of 208 payouts
-- (every campaign, offer and trial x 13 view counts x single-platform and
-- split-across-two), 205 are unchanged and 3 move the same way --
-- a video that clears the campaign's minimum across two platforms
-- combined but on neither alone now earns its guarantee instead of
-- nothing. That is the gate changing from the best single platform to
-- combined reach (see clip-payout.ts), which can only ever pay more.
-- No payout anywhere goes down.

-- 1. A TIERED campaign's lowest tier is the amount it guarantees per
--    video, so it becomes basePayCents. Only where that provably changes
--    no payout: if the campaign's minimum-views gate sits BELOW the entry
--    tier there is a band of view counts that earns nothing today and
--    would start earning the guarantee, so those are left with a null
--    base and keep paying from the bonus table exactly as before. The
--    card still shows their entry tier -- getPayRateLabel falls back to it.
UPDATE "Campaign" c
SET "basePayCents" = entry."payoutCents"
FROM (
  SELECT DISTINCT ON ("campaignId") "campaignId", "minViews", "payoutCents"
  FROM "CampaignPayoutTier"
  ORDER BY "campaignId", "minViews" ASC
) entry
WHERE c."id" = entry."campaignId"
  AND c."payModel" = 'TIERED'
  AND c."basePayCents" IS NULL
  AND c."minViewsThreshold" >= entry."minViews";

-- 2. MONTHLY never reached production, so this is belt and braces: a
--    retainer divided by the month's cap is the per-video rate it was
--    always paying, floored so the month's total cannot exceed it.
UPDATE "Campaign"
SET "basePayCents" = COALESCE(
      "basePayCents",
      FLOOR("monthlyRetainerCents"::numeric / GREATEST("maxVideosPerMonth", 1))::int
    )
WHERE "payModel" = 'MONTHLY' AND "monthlyRetainerCents" IS NOT NULL;

UPDATE "CampaignOffer" o
SET "basePayCents" = COALESCE(
      o."basePayCents",
      FLOOR(o."monthlyRetainerCents"::numeric / GREATEST(c."maxVideosPerMonth", 1))::int
    )
FROM "Campaign" c
WHERE c."id" = o."campaignId"
  AND o."payModel" = 'MONTHLY'
  AND o."monthlyRetainerCents" IS NOT NULL;

UPDATE "CampaignTrial" t
SET "basePayCents" = COALESCE(
      t."basePayCents",
      FLOOR(t."monthlyRetainerCents"::numeric / GREATEST(c."maxVideosPerMonth", 1))::int
    )
FROM "Campaign" c
WHERE c."id" = t."campaignId"
  AND t."payModel" = 'MONTHLY'
  AND t."monthlyRetainerCents" IS NOT NULL;

-- 3. Both retired models land on BASE_ONLY: a guarantee per video, with
--    whatever view bonuses the row already had.
UPDATE "Campaign"      SET "payModel" = 'BASE_ONLY' WHERE "payModel" IN ('TIERED', 'MONTHLY');
UPDATE "CampaignOffer" SET "payModel" = 'BASE_ONLY' WHERE "payModel" IN ('TIERED', 'MONTHLY');
UPDATE "CampaignTrial" SET "payModel" = 'BASE_ONLY' WHERE "payModel" IN ('TIERED', 'MONTHLY');

-- AlterEnum
BEGIN;
CREATE TYPE "PayModel_new" AS ENUM ('CPM_LINEAR', 'BASE_ONLY', 'BASE_PLUS_CPM');
ALTER TABLE "public"."Campaign" ALTER COLUMN "payModel" DROP DEFAULT;
ALTER TABLE "public"."CampaignOffer" ALTER COLUMN "payModel" DROP DEFAULT;
ALTER TABLE "public"."CampaignTrial" ALTER COLUMN "payModel" DROP DEFAULT;
ALTER TABLE "Campaign" ALTER COLUMN "payModel" TYPE "PayModel_new" USING ("payModel"::text::"PayModel_new");
ALTER TABLE "CampaignOffer" ALTER COLUMN "payModel" TYPE "PayModel_new" USING ("payModel"::text::"PayModel_new");
ALTER TABLE "CampaignTrial" ALTER COLUMN "payModel" TYPE "PayModel_new" USING ("payModel"::text::"PayModel_new");
ALTER TYPE "PayModel" RENAME TO "PayModel_old";
ALTER TYPE "PayModel_new" RENAME TO "PayModel";
DROP TYPE "public"."PayModel_old";
ALTER TABLE "Campaign" ALTER COLUMN "payModel" SET DEFAULT 'CPM_LINEAR';
ALTER TABLE "CampaignOffer" ALTER COLUMN "payModel" SET DEFAULT 'CPM_LINEAR';
ALTER TABLE "CampaignTrial" ALTER COLUMN "payModel" SET DEFAULT 'CPM_LINEAR';
COMMIT;

-- AlterTable
-- The advertised range's upper figures. They never pay anyone: a creator
-- is paid the rate on the offer they are on, and these say how high that
-- ladder is allowed to reach.
ALTER TABLE "Campaign" DROP COLUMN "monthlyRetainerCents",
ADD COLUMN     "basePayMaxCents" INTEGER,
ADD COLUMN     "cpmCentsMax" INTEGER;

-- AlterTable
ALTER TABLE "CampaignOffer" DROP COLUMN "monthlyRetainerCents";

-- AlterTable
ALTER TABLE "CampaignTrial" DROP COLUMN "monthlyRetainerCents";
