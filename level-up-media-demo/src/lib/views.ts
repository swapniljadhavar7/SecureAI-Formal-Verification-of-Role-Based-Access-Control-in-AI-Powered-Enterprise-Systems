import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/** View counts read from the stored snapshots, for rank and the leaderboard. */

/**
 * Total views on approved, still-tracked posts as of `at`, per user. Reads
 * the latest snapshot at or before that instant for every post, so the
 * difference between two calls is the views gained in between -- the same
 * numbers payouts are computed from, never a second source.
 */
export async function viewsAtByUser(
  userIds: string[],
  at: Date,
  campaignIds: string[] | null,
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  if (userIds.length === 0) return totals;
  if (campaignIds !== null && campaignIds.length === 0) return totals;

  const campaignFilter =
    campaignIds === null
      ? Prisma.empty
      : Prisma.sql`AND s."campaignId" IN (${Prisma.join(campaignIds)})`;

  const rows = await prisma.$queryRaw<{ userId: string; viewCount: number }[]>`
    SELECT DISTINCT ON (v."submissionId") s."userId", v."viewCount"
    FROM "ViewSnapshot" v
    JOIN "Submission" s ON s.id = v."submissionId"
    JOIN "LinkedAccount" la ON la.id = s."linkedAccountId"
    WHERE s."userId" IN (${Prisma.join(userIds)})
      AND s.status = 'APPROVED'
      AND la."removedAt" IS NULL
      AND v."capturedAt" <= (${at})::timestamptz AT TIME ZONE 'UTC'
      ${campaignFilter}
    ORDER BY v."submissionId", v."capturedAt" DESC
  `;
  for (const r of rows) {
    totals.set(r.userId, (totals.get(r.userId) ?? 0) + r.viewCount);
  }
  return totals;
}

/** The most recent view count for each submission, in one indexed query. */
export async function getLatestViews(submissionIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (submissionIds.length === 0) return out;
  const rows = await prisma.$queryRaw<{ submissionId: string; viewCount: number }[]>`
    SELECT DISTINCT ON ("submissionId") "submissionId", "viewCount"
    FROM "ViewSnapshot"
    WHERE "submissionId" IN (${Prisma.join(submissionIds)})
    ORDER BY "submissionId", "capturedAt" DESC
  `;
  for (const r of rows) out.set(r.submissionId, r.viewCount);
  return out;
}
