-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "discordSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "discordDms" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "Notification_discordSentAt_createdAt_idx" ON "Notification"("discordSentAt", "createdAt");

