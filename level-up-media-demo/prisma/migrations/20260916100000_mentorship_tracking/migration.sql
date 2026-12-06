-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'PAUSED', 'GRADUATED', 'CHURNED');
CREATE TYPE "ActionableStatus" AS ENUM ('ASSIGNED', 'IN_PROGRESS', 'DONE', 'DROPPED');
CREATE TYPE "SnapshotSource" AS ENUM ('PLATFORM', 'MANUAL', 'MIXED');
CREATE TYPE "InterventionType" AS ENUM ('COACHING_CALL', 'ACTIONABLE', 'FORMAT_SWITCH', 'SCRIPT_REVIEW', 'OTHER');

-- CreateTable
CREATE TABLE "StudentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "niche" TEXT,
    "goal" TEXT,
    "mentorAdminId" TEXT,
    "status" "StudentStatus" NOT NULL DEFAULT 'ONBOARDING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "internalNotes" TEXT,
    "receiptToken" TEXT,
    "receiptAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Audit" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "performedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "performedByAdminId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "strengths" TEXT[],
    "weaknesses" TEXT[],
    "reviewedUrls" TEXT[],
    "internalNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoachingReview" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "heldAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMins" INTEGER,
    "coachAdminId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "summary" TEXT,
    "internalNotes" TEXT,
    "recordingUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoachingReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Actionable" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "status" "ActionableStatus" NOT NULL DEFAULT 'ASSIGNED',
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "assignedByAdminId" TEXT NOT NULL,
    "fromCallId" TEXT,

    CONSTRAINT "Actionable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenteeBaseline" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "capturedByAdminId" TEXT NOT NULL,
    "avgViewsPerVideo" INTEGER NOT NULL,
    "avgMonthlyViews" INTEGER NOT NULL,
    "monthlyIncomeCents" INTEGER,
    "followerCount" INTEGER,
    "activeDeals" INTEGER NOT NULL,
    "formatQualityNotes" TEXT,

    CONSTRAINT "MenteeBaseline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgressSnapshot" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "snapshotDate" TIMESTAMP(3) NOT NULL,
    "avgViewsPerVideo" INTEGER NOT NULL,
    "monthlyViews" INTEGER NOT NULL,
    "monthlyIncomeCents" INTEGER,
    "followerCount" INTEGER,
    "activeDeals" INTEGER NOT NULL,
    "source" "SnapshotSource" NOT NULL DEFAULT 'MANUAL',
    "note" TEXT,
    "capturedByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgressSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Intervention" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" "InterventionType" NOT NULL,
    "description" TEXT NOT NULL,
    "linkedCallId" TEXT,
    "linkedActionableId" TEXT,
    "resultSnapshotId" TEXT,
    "attributedImpact" TEXT,
    "createdByAdminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Intervention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_userId_key" ON "StudentProfile"("userId");
CREATE UNIQUE INDEX "StudentProfile_email_key" ON "StudentProfile"("email");
CREATE UNIQUE INDEX "StudentProfile_receiptToken_key" ON "StudentProfile"("receiptToken");
CREATE INDEX "StudentProfile_status_startedAt_idx" ON "StudentProfile"("status", "startedAt");
CREATE INDEX "Audit_studentId_performedAt_idx" ON "Audit"("studentId", "performedAt");
CREATE INDEX "CoachingReview_studentId_heldAt_idx" ON "CoachingReview"("studentId", "heldAt");
CREATE INDEX "Actionable_studentId_status_idx" ON "Actionable"("studentId", "status");
CREATE UNIQUE INDEX "MenteeBaseline_studentId_key" ON "MenteeBaseline"("studentId");
CREATE INDEX "ProgressSnapshot_studentId_snapshotDate_idx" ON "ProgressSnapshot"("studentId", "snapshotDate");
CREATE INDEX "Intervention_studentId_date_idx" ON "Intervention"("studentId", "date");

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Audit" ADD CONSTRAINT "Audit_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CoachingReview" ADD CONSTRAINT "CoachingReview_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Actionable" ADD CONSTRAINT "Actionable_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Actionable" ADD CONSTRAINT "Actionable_fromCallId_fkey" FOREIGN KEY ("fromCallId") REFERENCES "CoachingReview"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MenteeBaseline" ADD CONSTRAINT "MenteeBaseline_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgressSnapshot" ADD CONSTRAINT "ProgressSnapshot_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_linkedCallId_fkey" FOREIGN KEY ("linkedCallId") REFERENCES "CoachingReview"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_linkedActionableId_fkey" FOREIGN KEY ("linkedActionableId") REFERENCES "Actionable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_resultSnapshotId_fkey" FOREIGN KEY ("resultSnapshotId") REFERENCES "ProgressSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
