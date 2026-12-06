import { redirect } from "next/navigation";
import { getSession, isAdminRole } from "@/lib/session";

/**
 * "Take me to my dashboard", wherever that is. Sign-in and the home page's
 * button both land here and get routed by role.
 */
export default async function DashboardPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login?callbackUrl=/dashboard");
  redirect(isAdminRole(session.user.role) ? "/admin" : "/creator");
}
