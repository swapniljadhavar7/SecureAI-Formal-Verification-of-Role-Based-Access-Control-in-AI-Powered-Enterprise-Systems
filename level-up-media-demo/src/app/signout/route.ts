import { signOut } from "@/auth";

/**
 * Signs out from a plain form POST, so the browser leaves the page.
 *
 * Signing out with a background fetch could fail: every response through
 * the proxy re-saves the session cookie, so a link prefetch or a dashboard
 * refresh still in flight when the fetch cleared the cookie wrote it back a
 * moment later, and the person stayed signed in. A form submission is a
 * page navigation: the browser drops those in-flight requests, and this
 * response, which clears the cookie, is the last word.
 *
 * Same-site only: a form on another site must not be able to sign people
 * out (SameSite=Lax keeps the cookie off that request, but this response's
 * Set-Cookie would still apply).
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return new Response("Cross-site sign-out refused", { status: 403 });
  }

  await signOut({ redirect: false });

  // A relative Location: behind Railway this server's own URL is
  // http://localhost:<port>, which the browser must never be sent to.
  return new Response(null, { status: 303, headers: { Location: "/" } });
}
