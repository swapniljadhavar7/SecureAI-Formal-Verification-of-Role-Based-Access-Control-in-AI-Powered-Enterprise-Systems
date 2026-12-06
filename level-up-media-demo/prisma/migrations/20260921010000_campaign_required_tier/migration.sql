-- Which membership a campaign is for. Null is public.
ALTER TABLE "Campaign" ADD COLUMN "requiredTier" "SubscriptionTier";
