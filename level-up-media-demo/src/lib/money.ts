export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

/** Same as formatCents, but drops a trailing ".00" for compact UI like card badges. */
export function formatCentsCompact(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** Parses a dollar-amount form field into integer cents. Empty/blank -> undefined. */
export function dollarsToCents(value: FormDataEntryValue | null): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const dollars = Number(value);
  if (!Number.isFinite(dollars)) return undefined;
  return Math.round(dollars * 100);
}

export function centsToDollarsInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2);
}
