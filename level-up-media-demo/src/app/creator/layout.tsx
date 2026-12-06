import { redirect } from "next/navigation";
import { getSession, isAdminRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { AppSidebar } from "@/components/layout/app-sidebar";
import type { NotificationItem } from "@/components/notifications/notification-bell";
import { LiveRefresh } from "@/components/live/live-refresh";
import { PageTransition } from "@/components/motion/page-transition";
import { CampaignAcceptedCelebration } from "@/components/campaigns/campaign-accepted-celebration";

/** Any signed-in account may open the creator area; an admin also gets a way back to /admin. */
export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user) redirect("/login?callbackUrl=/creator");

  const [notifications, user, uncelebrated] = session?.user
    ? await Promise.all([
        prisma.notification.findMany({
          where: { userId: session.user.id },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: { displayName: true },
        }),
        // The newest approval they haven't seen the "you're in" moment for.
        prisma.campaignEnrollment.findFirst({
          where: { userId: session.user.id, status: "APPROVED", celebratedAt: null },
          orderBy: { decidedAt: "desc" },
          select: {
            id: true,
            campaign: {
              select: {
                id: true,
                brandName: true,
                logoUrl: true,
                thumbnailUrl: true,
                requiredPlatforms: true,
              },
            },
          },
        }),
      ])
    : [[], null, null];

  const notificationItems: NotificationItem[] = notifications.map((n) => ({
    id: n.id,
    message: n.message,
    linkUrl: n.linkUrl,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <div className="flex min-h-full flex-1">
      <AppSidebar
        role="creator"
        // An admin may open creator pages; they get one link back to admin.
        showAdminReturn={isAdminRole(session?.user?.role)}
        notifications={notificationItems}
      />
      <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col px-4 pt-20 pb-28 sm:px-6 md:py-8">
        <PageTransition>{children}</PageTransition>
      </main>
      <LiveRefresh />
      {uncelebrated && (
        <CampaignAcceptedCelebration
          key={uncelebrated.id}
          enrollmentId={uncelebrated.id}
          campaign={uncelebrated.campaign}
          displayName={user?.displayName ?? ""}
        />
      )}
    </div>
  );
}
