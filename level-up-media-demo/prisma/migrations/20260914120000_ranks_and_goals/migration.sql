-- AlterEnum
ALTER TYPE "NotifType" ADD VALUE 'RANK_UP';

-- CreateEnum
CREATE TYPE "CreatorRank" AS ENUM ('ROOKIE', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'LEGEND');

-- CreateTable
CREATE TABLE "RankEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rank" "CreatorRank" NOT NULL,
    "achievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "RankEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorGoal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "monthlyTargetCents" INTEGER NOT NULL,
    "perVideoCents" INTEGER NOT NULL,
    "videosPerMonth" INTEGER NOT NULL,
    "cadenceDays" INTEGER NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "CreatorGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RankEvent_userId_rank_key" ON "RankEvent"("userId", "rank");
CREATE INDEX "RankEvent_userId_achievedAt_idx" ON "RankEvent"("userId", "achievedAt");
CREATE INDEX "CreatorGoal_userId_endedAt_idx" ON "CreatorGoal"("userId", "endedAt");

-- AddForeignKey
ALTER TABLE "RankEvent" ADD CONSTRAINT "RankEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreatorGoal" ADD CONSTRAINT "CreatorGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
