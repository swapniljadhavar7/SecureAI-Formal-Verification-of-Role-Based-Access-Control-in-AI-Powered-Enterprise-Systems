"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { runAction, type ActionResult } from "@/lib/action-result";

export type SearchHit = {
  kind: "creator" | "campaign";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

/** Creators and campaigns matching a query, a handful of each, for the command palette. */
export async function searchAdmin(query: string): Promise<ActionResult<SearchHit[]>> {
  return runAction({ kind: "ADMIN", action: "search" }, async () => {
    await requireAdmin();
    const q = query.trim();
    if (q.length < 2) return [];

    const [creators, campaigns] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: "CREATOR",
          OR: [
            { displayName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        select: { id: true, displayName: true, email: true },
        take: 5,
        orderBy: { displayName: "asc" },
      }),
      prisma.campaign.findMany({
        where: { brandName: { contains: q, mode: "insensitive" } },
        select: { id: true, brandName: true, status: true },
        take: 5,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return [
      ...campaigns.map<SearchHit>((c) => ({
        kind: "campaign",
        id: c.id,
        title: c.brandName,
        subtitle: c.status.toLowerCase(),
        href: `/admin/campaigns/${c.id}`,
      })),
      ...creators.map<SearchHit>((c) => ({
        kind: "creator",
        id: c.id,
        title: c.displayName,
        subtitle: c.email,
        href: `/admin/creators/${c.id}`,
      })),
    ];
  });
}
