CREATE TYPE "ActivityKind" AS ENUM ('CREATOR', 'CAMPAIGN', 'SUBMISSION', 'ACCOUNT', 'PAYOUT', 'ADMIN', 'SYSTEM', 'ERROR');

CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "kind" "ActivityKind" NOT NULL,
    "action" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "actorId" TEXT,
    "actorEmail" TEXT,
    "targetType" TEXT,
    "targetId" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ActivityLog_kind_createdAt_idx" ON "ActivityLog"("kind", "createdAt");
CREATE INDEX "ActivityLog_actorId_createdAt_idx" ON "ActivityLog"("actorId", "createdAt");
CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
