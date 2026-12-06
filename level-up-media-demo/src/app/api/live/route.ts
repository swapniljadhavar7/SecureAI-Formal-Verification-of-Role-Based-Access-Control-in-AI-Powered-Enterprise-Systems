import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isAdminRole } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * The "did anything change" beat the app polls. It answers with a version
 * string that moves whenever someone *else* did something worth
 * re-rendering for -- an admin approving, a creator submitting, a sync
 * landing -- plus the newest notification so the client can announce it.
 * A person's own actions are left out: their own screen already updated.
 */
export async function GET() {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;
  const admin = isAdminRole(session.user.role);

  const [latestActivity, latestNotification] = await Promise.all([
    prisma.activityLog.findFirst({
      where: {
        kind: { not: "ERROR" },
        NOT: { actorId: userId },
        // Admins watch the whole platform; a creator only needs to know
        // about the kinds of things that change their own pages.
        ...(admin ? {} : { kind: { in: ["SUBMISSION", "ACCOUNT", "CAMPAIGN", "ADMIN"] } }),
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    admin
      ? null
      : prisma.notification.findFirst({
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { id: true, message: true, linkUrl: true, createdAt: true },
        }),
  ]);

  const version = `${latestActivity?.createdAt.getTime() ?? 0}:${latestNotification?.createdAt.getTime() ?? 0}`;
  return NextResponse.json(
    {
      version,
      notification: latestNotification
        ? { id: latestNotification.id, message: latestNotification.message, linkUrl: latestNotification.linkUrl }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
