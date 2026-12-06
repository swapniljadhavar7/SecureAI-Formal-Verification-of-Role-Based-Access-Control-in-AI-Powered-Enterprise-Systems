/** The brand, wherever it's written out in copy rather than a logo. */
export const SITE_NAME = "Level Up Media";

/** The one-line description, used as the page description. */
export const SITE_DESCRIPTION =
  "Demo of a role-based creator campaign dashboard: an admin and a creator.";

/** The origin used for absolute addresses in page metadata. */
export function siteOrigin(): string {
  return (
    process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || "http://localhost:3000"
  );
}
