-- AlterTable
ALTER TABLE "Earning" ADD COLUMN     "basePartCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "paidAsTrial" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paidOfferId" TEXT,
ADD COLUMN     "variablePartCents" INTEGER NOT NULL DEFAULT 0;

