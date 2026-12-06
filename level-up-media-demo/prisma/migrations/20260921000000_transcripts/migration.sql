-- A video's spoken words, fetched once and kept: every fetch is billed, and
-- the Instagram one runs Whisper over the audio.

CREATE TYPE "TranscriptStatus" AS ENUM ('PENDING', 'READY', 'FAILED');

CREATE TABLE "Transcript" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "videoId" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "status" "TranscriptStatus" NOT NULL DEFAULT 'PENDING',
    "text" TEXT,
    "error" TEXT,
    "title" TEXT,
    "thumbnailUrl" TEXT,
    "authorHandle" TEXT,
    "durationSec" INTEGER,
    "costCents" INTEGER,
    "pendingRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transcript_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Transcript_userId_platform_videoId_key" ON "Transcript"("userId", "platform", "videoId");
CREATE INDEX "Transcript_userId_createdAt_idx" ON "Transcript"("userId", "createdAt");

ALTER TABLE "Transcript" ADD CONSTRAINT "Transcript_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
