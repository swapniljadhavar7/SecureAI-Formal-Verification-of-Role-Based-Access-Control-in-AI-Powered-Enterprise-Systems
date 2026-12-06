"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { runAction, type ActionResult } from "@/lib/action-result";
import { RANK_ORDER, rankIndex } from "@/lib/rank";
import type { CreatorRank } from "@/generated/prisma/client";

/**
 * Marks a rank-up moment as seen, so it's shown once and never again --
 * along with every lower rung, since celebrating Silver already covers
 * the Bronze underneath it.
 */
export async function dismissRankUp(rank: CreatorRank): Promise<ActionResult> {
  return runAction({ kind: "CREATOR", action: "rank.seen" }, async () => {
    const session = await requireUser();
    const covered = RANK_ORDER.filter((r) => rankIndex(r) <= rankIndex(rank));
    await prisma.rankEvent.updateMany({
      where: { userId: session.user.id, rank: { in: covered }, seenAt: null },
      data: { seenAt: new Date() },
    });
    revalidatePath("/creator");
  });
}
