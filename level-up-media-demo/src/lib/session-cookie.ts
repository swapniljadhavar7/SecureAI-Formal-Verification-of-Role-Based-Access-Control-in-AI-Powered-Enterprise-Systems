/**
 * Drops the session cookie from a list of Set-Cookie headers, chunks
 * included ("<name>.0", "<name>.1" for a large token). Pure, so it is tested.
 *
 * Used by the proxy: next-auth's middleware wrapper re-issues the session
 * cookie on every response it handles, link prefetches included. A
 * prefetch still in flight when someone signed out wrote the cookie back a
 * moment later, so they stayed signed in. The session is still refreshed
 * by /api/auth/session, which every signed-in page calls.
 */
export function withoutSessionCookie(setCookies: string[], cookieName: string): string[] {
  return setCookies.filter((header) => {
    const name = header.slice(0, header.indexOf("=")).trim();
    return name !== cookieName && !name.startsWith(`${cookieName}.`);
  });
}
