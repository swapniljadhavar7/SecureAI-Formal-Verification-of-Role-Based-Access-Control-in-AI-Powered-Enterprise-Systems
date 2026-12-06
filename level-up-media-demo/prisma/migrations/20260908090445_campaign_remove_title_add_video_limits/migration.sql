-- AlterTable
ALTER TABLE "Campaign" DROP COLUMN "title",
ADD COLUMN     "maxVideosPerMonth" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN     "minVideosPerMonth" INTEGER NOT NULL DEFAULT 10;

