/**
 * Creator locations are typed in freehand ("USA", "United States", "uk"),
 * so anything that groups by country has to normalise first. The canonical
 * names come from the platform's own Intl data; the aliases cover what
 * people actually type.
 */

let nameToCode: Map<string, string> | null = null;

const ALIASES: Record<string, string> = {
  usa: "US",
  us: "US",
  "u.s.": "US",
  "u.s.a.": "US",
  america: "US",
  "united states of america": "US",
  uk: "GB",
  "u.k.": "GB",
  britain: "GB",
  "great britain": "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  uae: "AE",
  "south korea": "KR",
  korea: "KR",
  russia: "RU",
  vietnam: "VN",
  iran: "IR",
  syria: "SY",
  laos: "LA",
  bolivia: "BO",
  venezuela: "VE",
  tanzania: "TZ",
  "czech republic": "CZ",
  czechia: "CZ",
  turkey: "TR",
  "türkiye": "TR",
  holland: "NL",
  "the netherlands": "NL",
  "ivory coast": "CI",
  "hong kong": "HK",
  macau: "MO",
  taiwan: "TW",
  palestine: "PS",
  "brunei": "BN",
  "cape verde": "CV",
  "swaziland": "SZ",
  "burma": "MM",
};

/** Every ISO 3166-1 alpha-2 region code the runtime knows. */
export function allRegionCodes(): string[] {
  const codes: string[] = [];
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a) + String.fromCharCode(b);
      codes.push(code);
    }
  }
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  // A code the runtime can't name comes back unchanged; drop those.
  return codes.filter((c) => {
    try {
      const n = names.of(c);
      return n !== undefined && n !== c;
    } catch {
      return false;
    }
  });
}

function buildIndex(): Map<string, string> {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const index = new Map<string, string>();
  for (const code of allRegionCodes()) {
    const name = names.of(code);
    if (name) index.set(name.toLowerCase(), code);
    index.set(code.toLowerCase(), code);
  }
  for (const [alias, code] of Object.entries(ALIASES)) index.set(alias, code);
  return index;
}

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Alpha-2 code for a typed location, or null when it doesn't resolve. */
export function countryCodeFor(text: string | null | undefined): string | null {
  if (!text) return null;
  nameToCode ??= buildIndex();
  const cleaned = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (nameToCode.has(cleaned)) return nameToCode.get(cleaned)!;
  // "Austin, Texas, USA" -- try the last comma-separated part.
  const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (nameToCode.has(parts[i])) return nameToCode.get(parts[i])!;
  }
  return null;
}

/** "US" -> the flag emoji, built from regional indicator symbols. */
export function flagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

/**
 * Country names for a picker, sorted and de-duplicated -- several
 * deprecated or alias codes share a name with the canonical one (UK and
 * GB are both "United Kingdom"), and a list wants each name once.
 */
export function countryNames(): string[] {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return [...new Set(allRegionCodes().map((c) => names.of(c) ?? c))].sort((a, b) =>
    a.localeCompare(b)
  );
}
