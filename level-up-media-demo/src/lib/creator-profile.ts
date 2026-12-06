import type { UgcExperience, ViewsGenerated } from "@/generated/prisma/client";

export const UGC_EXPERIENCE_LABELS: Record<UgcExperience, string> = {
  UNDER_1_MONTH: "Less than 1 month",
  UNDER_3_MONTHS: "Less than 3 months",
  UNDER_6_MONTHS: "Less than 6 months",
  OVER_6_MONTHS: "More than 6 months",
};

export const UGC_EXPERIENCE_OPTIONS = Object.entries(UGC_EXPERIENCE_LABELS) as [
  UgcExperience,
  string,
][];

/**
 * Read as floors, not ceilings: a creator states the reach they have passed
 * rather than one they are under. "Less than 2M" undersold someone on 1.9M
 * and gave a brand a ceiling to read instead of a track record.
 *
 * The enum values still say UNDER_*, because they are what is stored and
 * renaming them would need every existing answer remapped. The label is
 * the thing anyone sees; the band boundaries have not moved.
 */
export const VIEWS_GENERATED_LABELS: Record<ViewsGenerated, string> = {
  UNDER_500K: "Under 500K",
  UNDER_1M: "More than 500K",
  UNDER_2M: "More than 1M",
  OVER_2M: "More than 2M",
};

export const VIEWS_GENERATED_OPTIONS = Object.entries(VIEWS_GENERATED_LABELS) as [
  ViewsGenerated,
  string,
][];

/**
 * Links are entered one per line in a textarea -- creators paste from a
 * notes app or a browser tab list, and either way it arrives newline
 * separated rather than comma separated.
 */
export function parseLinkList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((line) => line.trim())
    .filter(Boolean);
}
