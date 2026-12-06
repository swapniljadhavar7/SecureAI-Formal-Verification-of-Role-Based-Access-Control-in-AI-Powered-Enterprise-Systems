-- CreateEnum
CREATE TYPE "SubscriptionTier" AS ENUM ('ACCESS', 'MENTORSHIP');

-- CreateEnum
CREATE TYPE "BillingPeriod" AS ENUM ('MONTHLY', 'QUARTERLY', 'YEARLY');

-- CreateTable
CREATE TABLE "SubscriptionPrice" (
    "id" TEXT NOT NULL,
    "tier" "SubscriptionTier" NOT NULL,
    "period" "BillingPeriod" NOT NULL,
    "basePriceCents" INTEGER NOT NULL,
    "discountEnabled" BOOLEAN NOT NULL DEFAULT false,
    "discountPriceCents" INTEGER,
    "discountLabel" TEXT,
    "discountEndsAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "SubscriptionPrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPrice_tier_period_key" ON "SubscriptionPrice"("tier", "period");

-- AddForeignKey
ALTER TABLE "SubscriptionPrice" ADD CONSTRAINT "SubscriptionPrice_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
