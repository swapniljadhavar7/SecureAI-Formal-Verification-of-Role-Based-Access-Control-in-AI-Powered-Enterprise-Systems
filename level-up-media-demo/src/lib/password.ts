/**
 * What counts as a usable password, and what to say when it isn't.
 *
 * Length is the rule that matters. Forcing a capital, a digit and a
 * symbol reliably produces `Password1!`, which is worse than a long thing
 * somebody can actually remember -- so this asks for length and refuses
 * the handful of passwords everyone tries first.
 *
 * Pure: no database, no network, no hashing. Safe to import on either
 * side, which is what lets the sign-up form say what's wrong before it
 * sends anything.
 */

export const MIN_PASSWORD_LENGTH = 10;
/** bcrypt silently truncates past 72 bytes, so refuse rather than mislead. */
export const MAX_PASSWORD_LENGTH = 72;

/**
 * The ones that turn up in every credential-stuffing list.
 *
 * Not a serious dictionary -- a real one belongs behind an API and this
 * is not that. It catches the passwords typed by someone who has decided
 * not to think about it, which is the realistic case here.
 */
const OBVIOUS = new Set([
  "password",
  "password1",
  "password123",
  "qwertyuiop",
  "1234567890",
  "123456789",
  "letmein123",
  "iloveyou123",
  "adminadmin",
  "welcome123",
  "changeme123",
]);

/**
 * Why this password can't be used, or null if it can.
 *
 * Returns the sentence a person should read. There are only a few reasons
 * and each has exactly one useful thing to say about it.
 */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters — length beats symbols`;
  }
  // Measured in bytes: bcrypt's limit is bytes, and an emoji is four of
  // them. A password that looks short enough but isn't would be cut off
  // silently, and the part past the cut would stop mattering.
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_LENGTH) {
    return `That's too long — keep it under ${MAX_PASSWORD_LENGTH} bytes`;
  }
  if (password.trim().length === 0) return "That's only spaces";
  if (OBVIOUS.has(password.toLowerCase())) {
    return "That's one of the first passwords anyone tries";
  }
  return null;
}

/** Lower-cased and trimmed, which is how every lookup stores it. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Good enough to catch a typo; the real check is whether sign-in works. */
export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
