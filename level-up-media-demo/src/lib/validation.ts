import { z } from "zod";
import { GENDER_OPTIONS, TARGET_GENDER_OPTIONS } from "@/lib/gender";
import {
  CampaignStatus,
  PayModel,
  Platform,
  UgcExperience,
  ViewsGenerated,
} from "@/generated/prisma/client";

export const linkedAccountSchema = z.object({
  campaignId: z.string().trim().min(1, "Choose a campaign"),
  platform: z.enum(Platform),
  handle: z
    .string()
    .trim()
    .min(1, "Handle is required")
    .max(100)
    .transform((v) => v.replace(/^@/, "")),
  profileUrl: z.url("Enter a valid URL").max(2000, "URL is too long"),
});

const optionalUrl = z
  .union([z.url("Enter a valid URL").max(2000, "URL is too long"), z.literal("")])
  .optional()
  .transform((v) => (v ? v : undefined));

export const campaignSchema = z
  .object({
    brandName: z
      .string()
      .trim()
      .min(1, "Brand name is required")
      .max(100, "Brand name is too long"),
    websiteUrl: optionalUrl,
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(5000, "Description is too long"),
    status: z.enum(CampaignStatus),
    payModel: z.enum(PayModel),
    cpmCents: z.number().int().nonnegative().optional(),
    basePayCents: z.number().int().nonnegative().optional(),
    // A campaign's trial, set at creation. Absent means no trial, which
    // is the same thing the CampaignTrial row's absence means.
    trial: z
      .object({
        maxDays: z.number().int().positive().nullable(),
        maxVideos: z.number().int().positive().nullable(),
        requiredVideos: z.number().int().positive(),
        requiredViews: z.number().int().nonnegative(),
        payModel: z.enum(PayModel),
        basePayCents: z.number().int().nonnegative(),
        cpmCents: z.number().int().nonnegative(),
      })
      .optional(),
    // The TOP of the pay range -- the highest a video may be worth on
    // this campaign. The rate above is the bottom, so there is one copy of
    // each end and no way for them to disagree. Which column it is stored
    // in follows the pay model (`rangeTopColumns`), and setting it also
    // generates the two end offers.
    payRangeTopCents: z.number().int().nonnegative().optional(),
    budgetCents: z.number().int().nonnegative("Budget must be 0 or more"),
    minViewsThreshold: z.number().int().nonnegative(),
    viewLockDays: z.number().int().positive("View lock days must be at least 1"),
    perVideoCapCents: z.number().int().nonnegative().optional(),
    perPlatformCapCents: z.number().int().nonnegative().optional(),
    maxPostsPerDay: z.number().int().min(1).max(50).nullable(),
    minVideosPerMonth: z.number().int().positive("Minimum videos per month must be at least 1"),
    maxVideosPerMonth: z.number().int().positive("Maximum videos per month must be at least 1"),
    maxApplicants: z.number().int().positive().optional(),
    creatorsWantedMin: z.number().int().positive().optional(),
    creatorsWantedMax: z.number().int().positive().optional(),
    targetLocations: z.array(z.string().trim().min(1).max(100)).max(50),
    targetAgeMin: z.number().int().positive().max(120).optional(),
    targetAgeMax: z.number().int().positive().max(120).optional(),
    targetNiches: z.array(z.string().trim().min(1).max(50)).max(50),
    // One of the listed options, or nothing for "any".
    targetGender: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined),
      z.enum(TARGET_GENDER_OPTIONS, { message: "Pick one from the list" }).optional(),
    ),
    socialLinks: z
      .array(
        z.object({
          platform: z.enum(Platform),
          url: z.url("Enter a valid URL").max(2000, "URL is too long"),
        }),
      )
      .max(20)
      .optional(),
    contentExamples: z
      .array(
        z.object({
          kind: z.literal("LINK"),
          url: z.url("Enter a valid URL").max(2000, "URL is too long"),
        }),
      )
      .max(20)
      .optional(),
    requiredPlatforms: z.array(z.enum(Platform)),
    requiredHashtags: z.array(z.string().trim().min(1).max(100)).max(50),
    captionRequirement: z
      .string()
      .trim()
      .max(500, "Caption requirement is too long")
      .optional()
      .transform((v) => (v ? v : undefined)),
    linkInBioRequired: z.boolean(),
    templateUrl: optionalUrl,
    tutorialUrl: optionalUrl,
    startsAt: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined)),
    endsAt: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined)),
    tiers: z
      .array(
        z.object({
          minViews: z.number().int().nonnegative(),
          payoutCents: z.number().int().nonnegative(),
        }),
      )
      .max(50)
      .optional(),
  })
  .refine(
    (data) => data.payModel !== "CPM_LINEAR" || (data.cpmCents !== undefined && data.cpmCents > 0),
    { message: "CPM is required for a CPM-linear campaign", path: ["cpmCents"] },
  )
  .refine((data) => data.payModel === "CPM_LINEAR" || (data.basePayCents ?? 0) > 0, {
    message: "A per-video amount is required for a base-pay campaign",
    path: ["basePayCents"],
  })
  // The range has to be a range. A top below the bottom is the two inputs
  // entered the wrong way round, and silently ignoring it would advertise
  // a single rate while the admin believes they set a span.
  .refine(
    (data) =>
      data.payRangeTopCents === undefined ||
      data.payRangeTopCents === 0 ||
      data.payRangeTopCents >=
        ((data.payModel === "CPM_LINEAR" ? data.cpmCents : data.basePayCents) ?? 0),
    {
      message: "The highest rate has to be at least the lowest",
      path: ["payRangeTopCents"],
    },
  )
  .refine((data) => data.maxVideosPerMonth >= data.minVideosPerMonth, {
    message: "Max videos per month must be at least the minimum",
    path: ["maxVideosPerMonth"],
  })
  .refine(
    (data) =>
      data.creatorsWantedMin === undefined ||
      data.creatorsWantedMax === undefined ||
      data.creatorsWantedMax >= data.creatorsWantedMin,
    {
      message: "Max creators wanted must be at least the minimum",
      path: ["creatorsWantedMax"],
    },
  )
  .refine(
    (data) =>
      data.targetAgeMin === undefined ||
      data.targetAgeMax === undefined ||
      data.targetAgeMax >= data.targetAgeMin,
    { message: "Max target age must be at least the minimum", path: ["targetAgeMax"] },
  );

export const submissionLinkSchema = z.object({
  linkedAccountId: z.string().trim().min(1, "Choose a linked account"),
  postUrl: z.url("Enter a valid post URL").max(2000, "URL is too long"),
  captionUsed: z
    .string()
    .trim()
    .max(2000, "Caption is too long")
    .optional()
    .transform((v) => (v ? v : undefined)),
});

// A "clip" is one piece of content posted across a campaign's required
// platforms -- submitted together, one link per platform, since it only
// earns once every required platform is covered (see computeEarningAmountCents).
export const submissionSchema = z.object({
  campaignId: z.string().trim().min(1, "Choose a campaign"),
  links: z.array(submissionLinkSchema).min(1, "Add at least one link"),
});

/**
 * Creator intake. Only the two background questions are required -- the link
 * fields are proof-of-work a newer creator legitimately may not have yet, and
 * blocking onboarding on them would just produce junk URLs.
 */
export const creatorIntakeSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name").max(120),
  // Required: a campaign manager chasing a deadline needs to reach the
  // creator, and an empty column is the same as not having asked.
  //
  // Deliberately permissive about shape, strict about substance. Numbers
  // arrive with +, spaces, dashes and brackets from a dozen countries, so a
  // pattern would reject real numbers rather than catch typos; instead it
  // counts digits, which is the thing that actually has to be there.
  phone: z
    .string()
    .trim()
    .min(1, "Enter your phone number")
    .max(32, "That phone number is too long")
    .refine((v) => !/[a-z]/i.test(v), "Enter a phone number, digits only")
    .refine(
      (v) => (v.match(/\d/g) ?? []).length >= 7,
      "Enter your full phone number, including the country code",
    ),
  ugcExperience: z.enum(UgcExperience, "Pick how long you've been doing UGC"),
  viewsGenerated: z.enum(ViewsGenerated, "Pick how many views you've generated"),
  viralVideoUrls: z.array(z.string().trim().min(1).max(500)).max(20),
  topAccountUrls: z.array(z.string().trim().min(1).max(500)).max(20),
  portfolioUrl: optionalUrl,
  country: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v ? v : undefined)),
  age: z.number().int().positive().max(120).optional(),
  // One of the listed options, or nothing. No free text: see lib/gender.ts.
  gender: z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined),
    z.enum(GENDER_OPTIONS, { message: "Pick one from the list" }).optional(),
  ),
  niches: z.array(z.string().trim().min(1).max(50)).max(20),
});
