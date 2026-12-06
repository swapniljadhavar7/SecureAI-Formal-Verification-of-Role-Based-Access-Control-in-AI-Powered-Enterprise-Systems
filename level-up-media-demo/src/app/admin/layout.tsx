import { redirect } from "next/navigation";
import { getSession, isAdminRole } from "@/lib/session";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { CommandPalette } from "@/components/admin/command-palette";
import { LiveRefresh } from "@/components/live/live-refresh";
import { PageTransition } from "@/components/motion/page-transition";

/**
 * The second of three authorization layers (see docs/ARCHITECTURE.md). The
 * proxy has already turned away anyone whose JWT doesn't say ADMIN; this
 * checks the role as the database has it now, so an account demoted since
 * it signed in is sent to /creator here. Every admin action checks again
 * with requireAdmin().
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user) redirect("/login?callbackUrl=/admin");
  if (!isAdminRole(session.user.role)) redirect("/creator");

  return (
    <div className="flex min-h-full flex-1">
      <AppSidebar role="admin" notifications={[]} />
      <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col px-4 pt-20 pb-28 sm:px-6 md:py-8">
        <PageTransition>{children}</PageTransition>
      </main>
      <CommandPalette />
      <LiveRefresh />
    </div>
  );
}
