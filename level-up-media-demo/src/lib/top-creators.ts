import { prisma } from "@/lib/prisma";
import type { TopCreator } from "@/components/campaigns/campaign-detail-content";

/** Top 10 earners for each of the given campaigns, keyed by campaignId. */
export async function getTopCreatorsByCampaign(
  campaignIds: string[]
): Promise<Map<string, TopCreator[]>> {
  const result = new Map<string, TopCreator[]>();
  if (campaignIds.length === 0) return result;

  const grouped = await prisma.earning.groupBy({
    by: ["userId", "campaignId"],
    _sum: { amountCents: true },
    where: { campaignId: { in: campaignIds } },
  });

  const userIds = [...new Set(grouped.map((g) => g.userId))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, displayName: true },
  });
  const nameById = new Map(users.map((u) => [u.id, u.displayName]));

  const byCampaign = new Map<string, TopCreator[]>();
  for (const row of grouped) {
    const list = byCampaign.get(row.campaignId) ?? [];
    list.push({
      userId: row.userId,
      displayName: nameById.get(row.userId) ?? "Unknown",
      earningsCents: row._sum.amountCents ?? 0,
    });
    byCampaign.set(row.campaignId, list);
  }

  for (const [campaignId, list] of byCampaign) {
    result.set(
      campaignId,
      list.sort((a, b) => b.earningsCents - a.earningsCents).slice(0, 10)
    );
  }
  return result;
}
