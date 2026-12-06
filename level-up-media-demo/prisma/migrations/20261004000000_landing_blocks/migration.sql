-- The landing page, as editable blocks with a draft layer.
CREATE TABLE "LandingBlock" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "data" JSONB NOT NULL,
  "draftData" JSONB,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandingBlock_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LandingBlock_position_idx" ON "LandingBlock"("position");
