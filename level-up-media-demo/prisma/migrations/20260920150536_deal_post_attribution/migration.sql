-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "postMarker" TEXT;

-- AlterTable
ALTER TABLE "StudioAccount" ADD COLUMN     "dealId" TEXT;

-- CreateIndex
CREATE INDEX "StudioAccount_dealId_idx" ON "StudioAccount"("dealId");

-- AddForeignKey
ALTER TABLE "StudioAccount" ADD CONSTRAINT "StudioAccount_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
