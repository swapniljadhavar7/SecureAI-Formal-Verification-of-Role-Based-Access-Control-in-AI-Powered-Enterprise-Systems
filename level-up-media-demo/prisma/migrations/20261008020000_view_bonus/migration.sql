-- A deal's view-bonus table: what the brand wrote, and what we read from it.
ALTER TABLE "Deal" ADD COLUMN "viewBonusRaw" TEXT;
ALTER TABLE "Deal" ADD COLUMN "viewBonusTiers" JSONB;
ALTER TABLE "Deal" ADD COLUMN "viewBonusRepeatEveryViews" INTEGER;
ALTER TABLE "Deal" ADD COLUMN "viewBonusRepeatCents" INTEGER;
