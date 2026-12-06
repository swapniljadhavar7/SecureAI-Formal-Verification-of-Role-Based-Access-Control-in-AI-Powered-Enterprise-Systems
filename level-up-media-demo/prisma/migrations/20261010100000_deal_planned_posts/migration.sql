-- What the creator committed to posting, split out from what the brand
-- allows. Until now one column did both jobs, so choosing to post twice a
-- day rewrote the brand's terms to say it only permitted two.
ALTER TABLE "Deal" ADD COLUMN "plannedPostsPerDay" INTEGER;

-- Seed the commitment from the limit, because today they are the same
-- number: whatever the calendar last wrote is sitting in dailyPostingLimit.
-- Leaving the new column null would read as "no plan set" and drop every
-- existing brand out of the calendar's projection the moment this deploys,
-- which would look like a creator's forecast collapsing overnight. They
-- start equal and are free to diverge from here.
UPDATE "Deal" SET "plannedPostsPerDay" = "dailyPostingLimit";
