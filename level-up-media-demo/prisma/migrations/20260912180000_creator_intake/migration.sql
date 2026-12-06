CREATE TYPE "UgcExperience" AS ENUM ('UNDER_1_MONTH', 'UNDER_3_MONTHS', 'UNDER_6_MONTHS', 'OVER_6_MONTHS');
CREATE TYPE "ViewsGenerated" AS ENUM ('UNDER_500K', 'UNDER_1M', 'UNDER_2M', 'OVER_2M');

ALTER TABLE "User" ADD COLUMN "ugcExperience" "UgcExperience";
ALTER TABLE "User" ADD COLUMN "viewsGenerated" "ViewsGenerated";
ALTER TABLE "User" ADD COLUMN "viralVideoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN "topAccountUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN "portfolioUrl" TEXT;

-- Left NULL for everyone, including creators who signed up before intake
-- existed -- that's deliberate, it routes them to the same form rather than
-- quietly marking them done with no answers on file.
ALTER TABLE "User" ADD COLUMN "onboardedAt" TIMESTAMP(3);
