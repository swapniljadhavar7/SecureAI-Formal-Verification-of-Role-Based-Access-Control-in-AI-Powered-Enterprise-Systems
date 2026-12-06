/**
 * What an email address really is: which inbox it reaches, whether its
 * domain is a typo, and whether it's a throwaway.
 *
 * Pure. The one network question -- does the domain accept mail at all --
 * is in `email-address-server.ts`.
 *
 * Why the inbox matters: Gmail ignores dots and anything after a `+`, so
 * `allen.s@gmail.com`, `allens@gmail.com` and `allens+lum@gmail.com` are
 * one person, and before this they could be three accounts -- the same
 * creator applying twice and showing up as an "earlier applicant". Most
 * providers ignore the `+tag` too.
 */

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"]);

/**
 * Domains people really use. Sign-ups at these skip the DNS check, and a
 * domain one or two letters off one of them is treated as a typo of it.
 * Includes short look-alikes (mail.com, gmx.com) so they read as real
 * rather than as misspelt gmail.
 */
export const KNOWN_PROVIDERS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.co.in",
  "yahoo.ca",
  "yahoo.fr",
  "yahoo.de",
  "ymail.com",
  "rocketmail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "hotmail.fr",
  "hotmail.de",
  "hotmail.it",
  "outlook.com",
  "outlook.fr",
  "live.com",
  "live.co.uk",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "zoho.com",
  "yandex.com",
  "yandex.ru",
  "mail.com",
  "mail.ru",
  "gmx.com",
  "gmx.de",
  "gmx.net",
  "web.de",
  "qq.com",
  "163.com",
  "naver.com",
  "fastmail.com",
  "hey.com",
  "tutanota.com",
] as const;

const KNOWN = new Set<string>(KNOWN_PROVIDERS);

/** Inboxes that exist to be thrown away. Not exhaustive; the common ones. */
const DISPOSABLE = new Set([
  "mailinator.com",
  "10minutemail.com",
  "10minutemail.net",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "yopmail.com",
  "yopmail.net",
  "temp-mail.org",
  "tempmail.com",
  "tempmail.net",
  "tempmailo.com",
  "tempail.com",
  "temp-mail.io",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.de",
  "getnada.com",
  "nada.email",
  "dispostable.com",
  "maildrop.cc",
  "mailnesia.com",
  "mintemail.com",
  "mohmal.com",
  "emailondeck.com",
  "fakeinbox.com",
  "spamgourmet.com",
  "mytemp.email",
  "1secmail.com",
  "1secmail.org",
  "burnermail.io",
  "discard.email",
  "inboxkitten.com",
  "mailcatch.com",
  "moakt.com",
  "tmail.ws",
  "tmpmail.org",
  "emailfake.com",
  "fakemail.net",
  "minuteinbox.com",
  "spambox.us",
  "mail.tm",
]);

export function splitEmail(email: string): { local: string; domain: string } | null {
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return null;
  return { local: email.slice(0, at), domain: email.slice(at + 1).toLowerCase() };
}

/**
 * The inbox an address delivers to, for telling whether two accounts are
 * one person. Never stored or shown, and never used to send mail.
 */
export function canonicalMailbox(email: string): string {
  const parts = splitEmail(email.trim().toLowerCase());
  if (!parts) return email.trim().toLowerCase();
  const local = parts.local.replace(/\+.*$/, "");
  if (GMAIL_DOMAINS.has(parts.domain)) return `${local.replace(/\./g, "")}@gmail.com`;
  return `${local}@${parts.domain}`;
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const held = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
        // A swap of two neighbours ("gmial") counts as one slip.
        i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? held : Infinity,
      );
      previous = held;
    }
  }
  return row[b.length];
}

/** The provider this domain is a slip of the finger away from, or null. */
export function suggestDomain(domain: string): string | null {
  const d = domain.toLowerCase();
  if (KNOWN.has(d)) return null;
  let best: { domain: string; distance: number } | null = null;
  for (const known of KNOWN_PROVIDERS) {
    const distance = editDistance(d, known);
    const allowed = known.length >= 9 ? 2 : 1;
    if (distance <= allowed && (!best || distance < best.distance)) {
      best = { domain: known, distance };
    }
  }
  return best?.domain ?? null;
}

export function isGmailAddress(email: string): boolean {
  const parts = splitEmail(email.trim().toLowerCase());
  return parts !== null && GMAIL_DOMAINS.has(parts.domain);
}

export function isKnownProvider(domain: string): boolean {
  return KNOWN.has(domain.toLowerCase());
}

export function isDisposableDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  if (DISPOSABLE.has(d)) return true;
  // Throwaway services hand out subdomains too: x.mailinator.com.
  for (const bad of DISPOSABLE) if (d.endsWith(`.${bad}`)) return true;
  return false;
}

/**
 * What's wrong with an address before asking DNS, in words for the
 * sign-up form, or null if nothing obvious is.
 */
export function emailAddressProblem(email: string): string | null {
  const parts = splitEmail(email.trim());
  if (!parts) return "That doesn't look like an email address";
  // Throwaway first: some sit a letter or two from a real provider (yopmail, ymail).
  if (isDisposableDomain(parts.domain)) {
    return "Use an email address you'll keep. Temporary inboxes can't be used to sign up.";
  }
  const suggestion = suggestDomain(parts.domain);
  if (suggestion) return `Did you mean ${parts.local}@${suggestion}? Check the part after the @.`;
  return null;
}
