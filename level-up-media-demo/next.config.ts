import type { NextConfig } from "next";

/**
 * Sent with every response. The app had none, so:
 * - framing: another site could load an admin screen invisibly and trick a
 *   signed-in admin into pressing Approve. Nothing frames this site (the
 *   iframes in it frame *other* sites, such as YouTube), so it says never,
 *   both the old way and the CSP way.
 * - HSTS: once a browser has seen the site over HTTPS it never tries plain
 *   HTTP again. Browsers ignore it on http://localhost.
 * - nosniff: a response is served as the type it says, never re-guessed by
 *   the browser.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // Keep `next dev` from writing extra instruction files into the repo.
  agentRules: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  devIndicators: {
    // The left sidebar now owns the bottom-left corner (sign-out button).
    position: "bottom-right",
  },
};

export default nextConfig;
