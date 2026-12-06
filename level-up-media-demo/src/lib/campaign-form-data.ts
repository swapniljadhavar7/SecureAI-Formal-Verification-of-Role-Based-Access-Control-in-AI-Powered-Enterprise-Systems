import { campaignSchema } from "@/lib/validation";
import { dollarsToCents } from "@/lib/money";

/**
 * Reads the campaign form into what `campaignSchema` checks. Pure: the
 * create and edit actions call it, and it is tested without a database.
 * Money arrives in dollars and leaves in cents, via `dollarsToCents` only.
 */

function parseListField(formData: FormData, name: string): string[] {
  return String(formData.get(name) ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function parseJsonArray(formData: FormData, name: string): unknown[] | undefined {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function parseOptionalNumber(formData: FormData, name: string): number | undefined {
  const raw = formData.get(name);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

export function parseCampaignFormData(formData: FormData) {
  // The trial is one object or nothing at all: a campaign has a trial when
  // the terms exist, so an unchecked box means no terms rather than empty
  // ones.
  const trialOn = formData.get("trialEnabled") === "on";
  const trialNumber = (name: string) => {
    const raw = formData.get(name);
    if (typeof raw !== "string" || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const trial = trialOn
    ? {
        maxDays: trialNumber("trialMaxDays"),
        maxVideos: trialNumber("trialMaxVideos"),
        requiredVideos: trialNumber("trialRequiredVideos") ?? 1,
        requiredViews: trialNumber("trialRequiredViews") ?? 0,
        payModel: formData.get("trialPayModel") ?? "CPM_LINEAR",
        // One box per amount: "base + CPM" has two, and one shared box used
        // to save the same figure as both the per-video pay and the CPM.
        basePayCents: dollarsToCents(formData.get("trialBaseDollars")) ?? 0,
        cpmCents: dollarsToCents(formData.get("trialCpmDollars")) ?? 0,
      }
    : undefined;

  const tiersRaw = parseJsonArray(formData, "tiersJson");
  const tiers = tiersRaw
    ?.map((t) => {
      const row = t as { minViews?: unknown; payoutDollars?: unknown };
      return {
        minViews: Number(row.minViews),
        payoutCents: dollarsToCents(String(row.payoutDollars ?? "")) ?? 0,
      };
    })
    .filter((t) => Number.isFinite(t.minViews));

  const socialLinksRaw = parseJsonArray(formData, "socialLinksJson");
  const socialLinks = socialLinksRaw
    ?.map((s) => {
      const row = s as { platform?: unknown; url?: unknown };
      return { platform: String(row.platform ?? ""), url: String(row.url ?? "") };
    })
    .filter((s) => s.url.trim() !== "");

  const contentExamplesRaw = parseJsonArray(formData, "contentExamplesJson");
  const contentExamples = contentExamplesRaw
    ?.map((e) => {
      const row = e as Record<string, unknown>;
      return { kind: "LINK" as const, url: String(row.url ?? "").trim() };
    })
    .filter((e) => e.url !== "");

  const requiredHashtags = parseListField(formData, "requiredHashtags").map((tag) =>
    tag.replace(/^#/, ""),
  );

  return campaignSchema.safeParse({
    brandName: formData.get("brandName"),
    websiteUrl: formData.get("websiteUrl"),
    description: formData.get("description"),
    status: formData.get("status"),
    payModel: formData.get("payModel"),
    cpmCents: dollarsToCents(formData.get("cpmDollars")),
    basePayCents: dollarsToCents(formData.get("basePayDollars")),
    payRangeTopCents: dollarsToCents(formData.get("payRangeTopDollars")),
    trial,
    budgetCents: dollarsToCents(formData.get("budgetDollars")) ?? 0,
    minViewsThreshold: Number(formData.get("minViewsThreshold") ?? 0),
    viewLockDays: Number(formData.get("viewLockDays") ?? 0),
    perVideoCapCents: dollarsToCents(formData.get("perVideoCapDollars")),
    perPlatformCapCents: dollarsToCents(formData.get("perPlatformCapDollars")),
    // Blank means no daily cap, which the schema spells null; undefined
    // failed it, so every campaign saved with this optional box empty was
    // refused with "expected number, received undefined".
    maxPostsPerDay: parseOptionalNumber(formData, "maxPostsPerDay") ?? null,
    minVideosPerMonth: Number(formData.get("minVideosPerMonth") ?? 0),
    maxVideosPerMonth: Number(formData.get("maxVideosPerMonth") ?? 0),
    maxApplicants: parseOptionalNumber(formData, "maxApplicants"),
    creatorsWantedMin: parseOptionalNumber(formData, "creatorsWantedMin"),
    creatorsWantedMax: parseOptionalNumber(formData, "creatorsWantedMax"),
    targetLocations: parseListField(formData, "targetLocations"),
    targetAgeMin: parseOptionalNumber(formData, "targetAgeMin"),
    targetAgeMax: parseOptionalNumber(formData, "targetAgeMax"),
    targetNiches: parseListField(formData, "targetNiches"),
    targetGender: formData.get("targetGender"),
    socialLinks,
    contentExamples,
    requiredPlatforms: formData.getAll("requiredPlatforms"),
    requiredHashtags,
    captionRequirement: formData.get("captionRequirement"),
    linkInBioRequired: formData.get("linkInBioRequired") === "on",
    templateUrl: formData.get("templateUrl"),
    tutorialUrl: formData.get("tutorialUrl"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    tiers,
  });
}
