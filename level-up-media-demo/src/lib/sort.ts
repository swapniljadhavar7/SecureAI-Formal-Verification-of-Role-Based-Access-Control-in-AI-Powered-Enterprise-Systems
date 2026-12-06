export type SortDir = "asc" | "desc";
export type Sort<F extends string> = { field: F; dir: SortDir };

/**
 * Parses "?sort=field-dir" into something a query can use, falling back to
 * the default when the value isn't one of the allowed options -- a URL is
 * user input and gets validated like any other.
 */
export function parseSort<F extends string>(
  raw: string | string[] | undefined,
  allowedFields: readonly F[],
  fallback: Sort<F>
): Sort<F> {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return fallback;
  const idx = value.lastIndexOf("-");
  if (idx === -1) return fallback;
  const field = value.slice(0, idx) as F;
  const dir = value.slice(idx + 1);
  if (!allowedFields.includes(field) || (dir !== "asc" && dir !== "desc")) {
    return fallback;
  }
  return { field, dir };
}

/** Comparator for in-memory sorting of rows that were already fetched. */
export function compareBy<T>(
  pick: (row: T) => string | number | Date | null | undefined,
  dir: SortDir
): (a: T, b: T) => number {
  return (a, b) => {
    const av = pick(a);
    const bv = pick(b);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    let cmp: number;
    if (av instanceof Date && bv instanceof Date) cmp = av.getTime() - bv.getTime();
    else if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
    else cmp = String(av).localeCompare(String(bv));
    return dir === "asc" ? cmp : -cmp;
  };
}
