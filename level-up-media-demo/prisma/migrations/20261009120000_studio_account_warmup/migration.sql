-- When a Studio account's posts start counting as paid work. Null means it
-- is still warming up, and nothing it posts is stored against a deal.
ALTER TABLE "StudioAccount" ADD COLUMN "trackingStartsAt" TIMESTAMP(3);

-- Every account that already exists has been tracking all along, so it must
-- keep doing so: leaving these null would stop tracking dead for everyone
-- currently using Studio, silently, at the next check.
--
-- Not simply "createdAt" like the LinkedAccount backfill. A Studio account's
-- posts are scraped from the platform's history, so the oldest one is
-- routinely older than the row that holds it. Backfilling to createdAt would
-- push those posts out of tracking and freeze their view counts, which are
-- what a deal's actuals are built from. The earliest post it already has is
-- the honest answer; createdAt is the floor for an account with no posts yet.
UPDATE "StudioAccount" sa
SET "trackingStartsAt" = LEAST(
  sa."createdAt",
  COALESCE(
    (SELECT MIN(p."postedAt") FROM "StudioPost" p WHERE p."accountId" = sa."id"),
    sa."createdAt"
  )
);
