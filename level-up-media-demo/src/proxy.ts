import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authConfig } from "@/auth.config";
import { withoutSessionCookie } from "@/lib/session-cookie";

const { auth } = NextAuth(authConfig);

const withAuth = auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;

  // The role-based access rules. Signed out, /admin and /creator go to
  // /login. Signed in as anything but ADMIN, /admin goes to /creator.
  const isAdminRoute = pathname.startsWith("/admin");
  const isCreatorRoute = pathname.startsWith("/creator");

  if (!user && (isAdminRoute || isCreatorRoute)) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute && user?.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/creator", req.nextUrl.origin));
  }

  return NextResponse.next();
});

/**
 * The auth checks above, minus next-auth's habit of re-issuing the session
 * cookie on every response. A link prefetch in flight when someone signed
 * out used to write the cookie back, leaving them signed in; see
 * lib/session-cookie.ts. /api/auth/session still keeps the session fresh.
 */
export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  // next-auth types the second argument as a route context; as a proxy it
  // receives the fetch event, the same as before it was wrapped.
  const response = await withAuth(request, event as unknown as Parameters<typeof withAuth>[1]);
  if (!(response instanceof Response)) return response;
  const all = response.headers.getSetCookie();
  const kept = withoutSessionCookie(all, authConfig.cookies.sessionToken.name);
  if (kept.length !== all.length) {
    response.headers.delete("set-cookie");
    for (const cookie of kept) response.headers.append("set-cookie", cookie);
  }
  return response;
}

export const config = {
  // Every page except API routes and static files. The sign-in and role
  // checks above only act on /admin and /creator.
  // /signout is left alone too: it has nothing to check, and its
  // cookie-clearing response must be the last word.
  matcher: ["/((?!api|_next|signout|.*\\..*).*)"],
};
