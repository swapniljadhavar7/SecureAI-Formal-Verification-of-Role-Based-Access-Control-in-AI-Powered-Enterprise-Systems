/**
 * Search on the list pages: the term lives in the URL as `?q=`, beside
 * `?sort=` and the filters, so a search survives a refresh, can be linked
 * to, and is applied by the server component that runs the query -- not by
 * a client filtering whatever rows happened to load.
 *
 * Pure, so both the search box and the pages can use it.
 */

/** The URL parameter every list page reads its search from. */
export const SEARCH_PARAM = "q";

/** Longer than any name, email or handle; shorter than a pasted essay. */
export const MAX_SEARCH_LENGTH = 100;

/**
 * The search term from `searchParams`, or null for none. Trimmed, the first
 * of a repeated parameter, and capped, so a hand-typed URL can't hand the
 * database a megabyte to scan for.
 */
export function parseSearch(raw: string | string[] | undefined | null): string | null {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const term = (first ?? "").trim().slice(0, MAX_SEARCH_LENGTH).trim();
  return term.length > 0 ? term : null;
}

/**
 * The address for this page with the search set to `term`, every other
 * parameter kept. An empty term removes `?q=` rather than leaving it blank.
 */
export function searchHref(pathname: string, current: string, term: string): string {
  const next = new URLSearchParams(current);
  const parsed = parseSearch(term);
  if (parsed) next.set(SEARCH_PARAM, parsed);
  else next.delete(SEARCH_PARAM);
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * A case-insensitive "contains" for a Prisma string field. Prisma escapes
 * the term itself, so `%` and `_` are searched for literally.
 */
export function textMatch(term: string) {
  return { contains: term, mode: "insensitive" as const };
}

/** In-memory version, for lists a page already holds in full. */
export function matchesSearch(
  term: string | null,
  ...fields: (string | null | undefined)[]
): boolean {
  if (!term) return true;
  const needle = term.toLowerCase();
  return fields.some((field) => field?.toLowerCase().includes(needle));
}
