import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { UnauthorizedError } from "@/lib/errors";

/**
 * A stale or corrupted session cookie (e.g. leftover from a different
 * NextAuth app on the same localhost origin) makes `auth()` throw instead
 * of resolving to null. Treat that as "not signed in" rather than crashing
 * the page.
 *
 * Separately, the JWT session cookie is self-contained and isn't
 * re-validated against the database by default -- if the underlying user
 * row is gone (e.g. the local dev database was reset/reseeded, or the
 * account was deleted) but the browser still holds a previously-issued,
 * signature-valid cookie, `auth()` happily returns a "logged in" session
 * for a user that no longer exists. Every write keyed by that id then
 * fails with a raw FK/"record not found" error instead of a clean
 * "you must be logged in". Guard against that here, once, for every caller.
 *
 * The same read refreshes the role and suspension. The JWT carries the role
 * as it was at sign-in, which is what the proxy checks; everything on the
 * server goes through here instead, so demoting or suspending an account
 * takes effect on its next request rather than when its cookie expires.
 */
export async function getSession() {
  let session;
  try {
    session = await auth();
  } catch {
    return null;
  }

  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, suspendedAt: true },
  });
  if (!user || user.suspendedAt) return null;

  session.user.role = user.role === "ADMIN" ? "ADMIN" : "CREATOR";
  return session;
}

/** The demo has two roles: ADMIN and CREATOR. */
export function isAdminRole(role: string | undefined): boolean {
  return role === "ADMIN";
}

/** Throws if nobody's signed in. Returns the session otherwise. */
export async function requireUser() {
  const session = await getSession();
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  return session;
}

/** Throws if the current session isn't an admin. Returns the session otherwise. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session || !isAdminRole(session.user.role)) {
    throw new UnauthorizedError("Admins only");
  }
  return session;
}
