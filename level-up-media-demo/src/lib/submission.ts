import { SubStatus } from "@/generated/prisma/client";

export const SUB_STATUS_LABELS: Record<SubStatus, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  NEEDS_CHANGES: "Needs changes",
};
