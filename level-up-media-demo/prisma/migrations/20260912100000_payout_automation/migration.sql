-- Earning: record what actually drove the payout, separately from combined reach.
-- viewsCounted stays the summed cross-platform number (brand reporting); payoutViews
-- is the number the money was calculated from -- the same sum for CPM campaigns, but
-- the single best platform for tiered/retainer ones.
ALTER TABLE "Earning" ADD COLUMN "payoutViews" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Earning" ADD COLUMN "payoutPlatform" "Platform";

-- Backfill: every existing row was computed under the old "always the sum" rule,
-- so payoutViews starts equal to viewsCounted. Tiered campaigns get corrected on
-- their next recompute, which is also when payoutPlatform first gets set.
UPDATE "Earning" SET "payoutViews" = "viewsCounted";

-- Stripe Connect Express: we store only the pointer to the account, never KYC data.
ALTER TABLE "User" ADD COLUMN "stripeAccountId" TEXT;
ALTER TABLE "User" ADD COLUMN "stripePayoutsEnabled" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "User_stripeAccountId_key" ON "User"("stripeAccountId");

ALTER TYPE "PayoutMethod" ADD VALUE 'STRIPE';
ALTER TYPE "PayoutStatus" ADD VALUE 'IN_TRANSIT' AFTER 'PENDING';

ALTER TABLE "Payout" ADD COLUMN "requestedByCreator" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Payout" ADD COLUMN "failureReason" TEXT;

CREATE INDEX "Payout_userId_status_idx" ON "Payout"("userId", "status");
