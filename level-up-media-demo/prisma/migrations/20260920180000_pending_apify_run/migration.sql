-- Remembers a run that was still going when we stopped waiting, so the next
-- check collects it instead of paying for a duplicate.
ALTER TABLE "StudioAccount" ADD COLUMN "pendingRunId" TEXT;
ALTER TABLE "ReferenceCreator" ADD COLUMN "pendingRunId" TEXT;
