import { normalizeGender, normalizeTargetGender } from "@/lib/gender";

type CreatorProfile = {
  country: string | null;
  age: number | null;
  gender: string | null;
  niches: string[];
};

type CampaignTargeting = {
  targetLocations: string[];
  targetAgeMin: number | null;
  targetAgeMax: number | null;
  targetNiches: string[];
  targetGender: string | null;
};

/**
 * Percentage of the campaign's stated targeting criteria a creator
 * satisfies. A campaign with no targeting set at all is open to everyone,
 * so it reports a full match. Criteria the creator hasn't filled in on
 * their profile don't count against them -- they're just not counted.
 */
export function computeMatchPercent(
  creator: CreatorProfile,
  campaign: CampaignTargeting
): number {
  const checks: boolean[] = [];

  if (campaign.targetLocations.length > 0) {
    checks.push(!!creator.country && campaign.targetLocations.includes(creator.country));
  }
  if (campaign.targetAgeMin !== null || campaign.targetAgeMax !== null) {
    checks.push(
      creator.age !== null &&
        (campaign.targetAgeMin === null || creator.age >= campaign.targetAgeMin) &&
        (campaign.targetAgeMax === null || creator.age <= campaign.targetAgeMax)
    );
  }
  if (campaign.targetNiches.length > 0) {
    checks.push(creator.niches.some((n) => campaign.targetNiches.includes(n)));
  }
  // Old profiles hold free text: compare the options both sides read as. A
  // creator who didn't say (or said "Prefer not to say") isn't counted.
  const target = normalizeTargetGender(campaign.targetGender);
  const gender = normalizeGender(creator.gender);
  if (target && gender && gender !== "Prefer not to say") {
    checks.push(gender === target);
  }

  if (checks.length === 0) return 100;
  const satisfied = checks.filter(Boolean).length;
  return Math.round((satisfied / checks.length) * 100);
}
