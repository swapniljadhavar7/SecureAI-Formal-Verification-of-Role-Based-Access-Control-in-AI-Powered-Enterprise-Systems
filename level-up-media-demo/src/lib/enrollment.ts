import { EnrollStatus } from "@/generated/prisma/client";

export const ENROLL_STATUS_LABELS: Record<EnrollStatus, string> = {
  APPLIED: "Applied — pending review",
  APPROVED: "Approved",
  REJECTED: "Application rejected",
  REMOVED: "Removed from campaign",
};
