import type { ActivityKind } from "@/generated/prisma/client";

export const KIND_LABELS: Record<ActivityKind, string> = {
  CREATOR: "Creators",
  CAMPAIGN: "Campaigns",
  SUBMISSION: "Submissions",
  ACCOUNT: "Accounts",
  PAYOUT: "Payouts",
  MENTORSHIP: "Mentorship",
  ADMIN: "Admin",
  SYSTEM: "System",
  ERROR: "Errors",
};

// PAYOUT and MENTORSHIP stay in the enum for old rows, but those features
// were removed from this copy, so they are not offered as filters.
export const ALL_KINDS = (Object.keys(KIND_LABELS) as ActivityKind[]).filter(
  (kind) => kind !== "PAYOUT" && kind !== "MENTORSHIP",
);
