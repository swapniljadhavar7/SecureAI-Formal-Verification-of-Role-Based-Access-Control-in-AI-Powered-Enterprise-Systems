/**
 * Gender: a fixed list, not free text.
 *
 * It used to be a text box, so profiles hold anything people typed, and
 * matching compared strings exactly -- "male" never met a campaign wanting
 * "Male", and an answer outside any sensible list met nothing. The form now
 * offers these options and the server accepts only them. Old free-text
 * answers are read through `normalizeGender`, so the clear ones still count
 * and the rest read as not given. Nothing stored is rewritten.
 *
 * Plain module: the forms (client) and the validation and matching
 * (server) both import it.
 */

export const GENDER_OPTIONS = ["Male", "Female", "Non-binary", "Prefer not to say"] as const;
export type Gender = (typeof GENDER_OPTIONS)[number];

/** What a campaign can target: "Prefer not to say" isn't an audience. Empty means any. */
export const TARGET_GENDER_OPTIONS = ["Male", "Female", "Non-binary"] as const;
export type TargetGender = (typeof TARGET_GENDER_OPTIONS)[number];

const ALIASES: Record<string, Gender> = {
  male: "Male",
  m: "Male",
  man: "Male",
  men: "Male",
  boy: "Male",
  female: "Female",
  f: "Female",
  woman: "Female",
  women: "Female",
  girl: "Female",
  "non-binary": "Non-binary",
  "non binary": "Non-binary",
  nonbinary: "Non-binary",
  nb: "Non-binary",
  enby: "Non-binary",
  "prefer not to say": "Prefer not to say",
  "rather not say": "Prefer not to say",
};

/**
 * A stored answer → one of the options, or null if it isn't clearly one.
 * Exact options pass through; old free text is matched loosely.
 */
export function normalizeGender(raw: string | null | undefined): Gender | null {
  if (!raw) return null;
  const exact = GENDER_OPTIONS.find((g) => g === raw);
  if (exact) return exact;
  return ALIASES[raw.trim().toLowerCase().replace(/\s+/g, " ")] ?? null;
}

/** The target a campaign set, or null for any. */
export function normalizeTargetGender(raw: string | null | undefined): TargetGender | null {
  const g = normalizeGender(raw);
  return g && g !== "Prefer not to say" ? g : null;
}
