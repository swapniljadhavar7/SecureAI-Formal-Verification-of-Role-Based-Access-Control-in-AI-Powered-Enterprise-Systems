"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/session";
import { logActivity } from "@/lib/activity-log";

/**
 * Called by the client-side error boundaries, which are the only place a
 * render-time crash can be caught. By the time one fires, Next has already
 * stripped the error to a digest in production -- so the browser sends
 * whatever it still has (message, digest, page) and this attaches who and
 * where before writing it down.
 */
export async function reportClientError(input: {
  message: string;
  digest?: string;
  stack?: string;
  pathname: string;
}): Promise<void> {
  const session = await getSession().catch(() => null);
  const userAgent = (await headers()).get("user-agent");

  logActivity({
    kind: "ERROR",
    action: "page.crash",
    message: input.message || "Page failed to render",
    actorId: session?.user?.id ?? null,
    actorEmail: session?.user?.email ?? null,
    targetType: "Page",
    targetId: input.pathname,
    details: {
      digest: input.digest ?? null,
      stack: input.stack ?? null,
      pathname: input.pathname,
      userAgent,
      role: session?.user?.role ?? null,
    },
  });
}
