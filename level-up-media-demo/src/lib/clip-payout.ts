import type { PayModel, Platform } from "@/generated/prisma/client";
import { baseWithBonusCents, hasBasePay, hasCpm, paysViewBonuses } from "@/lib/pay-structure";

/**
 * One approved platform post inside a clip group. A clip group can never hold
 * two submissions on the same platform (enforced by clip-matching), so each
 * entry here is a distinct platform.
 */
export type ApprovedPost = {
  platform: Platform;
  views: number;
};

export type ClipPayoutInput = {
  payModel: PayModel;
  cpmCents: number | null;
  /** Guaranteed cents per video, for BASE_ONLY and BASE_PLUS_CPM. */
  basePayCents: number | null;
  /** View bonuses. Only BASE_ONLY pays from them. */
  tiers: { minViews: number; payoutCents: number }[];
  minViewsThreshold: number;
  perVideoCapCents: number | null;
  perPlatformCapCents: number | null;
  requiredPlatforms: Platform[];
  approved: ApprovedPost[];
  /** Already-earned total across this creator's OTHER clips on this campaign. */
  otherClipsEarnedCents: number;
};

export type ClipPayoutResult = {
  /** Combined reach across every platform. Brand-facing reporting number. */
  sumViews: number;
  /**
   * The number that actually decided the money: the combined sum where CPM
   * pays, and the single best-performing platform where a view bonus does.
   * Kept separate from sumViews because for a bonus campaign those two
   * differ, and storing only one makes the payout impossible to audit after
   * the fact.
   */
  payoutViews: number;
  amountCents: number;
  /** Which platform's view count drove a bonus payout, for the audit trail. */
  payoutPlatform: Platform | null;
  /**
   * The guaranteed part and the view-driven part of `amountCents`, before
   * caps. A BASE_PLUS_CPM payout is one number to the creator but two
   * decisions, and a dispute months later is always about which half was
   * wrong.
   *
   * On a BASE_ONLY video that reached a milestone the whole amount is the
   * guaranteed part: the bonus replaced the guarantee rather than adding to
   * it, so there is no second half to attribute.
   */
  basePartCents: number;
  variablePartCents: number;
};

/**
 * Decides what one clip (one unique video, posted across platforms) earns.
 *
 * The three models count views differently, and the difference is the whole
 * point:
 *
 *   CPM_LINEAR -- paid per thousand views delivered, so every platform's
 *   views count and they are summed. 8k + 12k = 20k paid views.
 *
 *   BASE_ONLY -- a guaranteed amount per video, lifted to a view milestone
 *   when one is reached. A milestone rewards one video reaching a number,
 *   so only the best single platform counts toward it: 8k + 12k does NOT
 *   reach a 20k bonus; it reaches whatever 12k alone reaches. The guarantee
 *   is the floor when no milestone is reached.
 *
 *   BASE_PLUS_CPM -- the guaranteed amount, and CPM on the summed views on
 *   top. The CPM takes the place of the bonuses; paying both would pay
 *   twice for the same views.
 *
 * Which structure applies to a given creator is not decided here: a creator
 * mid-trial is on trial pay and one placed on an offer is on offer pay, both
 * resolved by `pay-structure.ts` before this is called. This function only
 * ever sees the structure that won.
 *
 * Pure and DB-free on purpose: this is the one place money is decided, so it
 * has to be checkable without a database.
 */
export function computeClipPayout(input: ClipPayoutInput): ClipPayoutResult {
  const {
    payModel,
    cpmCents,
    basePayCents,
    tiers,
    minViewsThreshold,
    perVideoCapCents,
    perPlatformCapCents,
    requiredPlatforms,
    approved,
    otherClipsEarnedCents,
  } = input;

  const sumViews = approved.reduce((total, post) => total + post.views, 0);

  const best = approved.reduce<ApprovedPost | null>(
    (leader, post) => (leader === null || post.views > leader.views ? post : leader),
    null,
  );
  const maxViews = best?.views ?? 0;

  const bonusPays = paysViewBonuses(payModel);
  const payoutViews = bonusPays ? maxViews : sumViews;
  const payoutPlatform = bonusPays ? (best?.platform ?? null) : null;

  const approvedPlatforms = new Set(approved.map((post) => post.platform));
  const allRequiredPlatformsCovered =
    requiredPlatforms.length > 0
      ? requiredPlatforms.every((platform) => approvedPlatforms.has(platform))
      : approved.length > 0;

  // The gate is combined reach, for every model including base pay. One
  // rule, no exceptions: "did this video get traction anywhere it went
  // out". A guaranteed rate is still only owed on a video that went out and
  // cleared the campaign's minimum -- a campaign that means to pay for the
  // work whatever it does says so by setting minViewsThreshold to 0.
  //
  // Deliberately the sum rather than `payoutViews`, even though a bonus is
  // decided by one platform. Gating a base-pay video on its best platform
  // alone would withhold the guarantee from a video that cleared the
  // minimum across two platforms, which is the stingier reading of the same
  // deal and not one any contract states.
  if (!allRequiredPlatformsCovered || sumViews < minViewsThreshold) {
    return {
      sumViews,
      payoutViews,
      amountCents: 0,
      payoutPlatform,
      basePartCents: 0,
      variablePartCents: 0,
    };
  }

  let basePartCents = 0;
  let variablePartCents = 0;

  if (bonusPays) {
    // The guarantee or the milestone reached, whichever is more -- one
    // amount, not two added together. It lands in basePartCents because
    // that is what the creator is owed for the video; there is no separate
    // bonus on top to attribute.
    basePartCents = baseWithBonusCents(basePayCents, tiers, payoutViews);
  } else {
    if (hasBasePay(payModel)) basePartCents = basePayCents ?? 0;
    // Paid in whole CPM units only -- partial thousands don't count.
    if (hasCpm(payModel)) variablePartCents = Math.floor(sumViews / 1000) * (cpmCents ?? 0);
  }

  let amountCents = basePartCents + variablePartCents;

  if (perVideoCapCents !== null) {
    amountCents = Math.min(amountCents, perVideoCapCents);
  }

  if (perPlatformCapCents !== null) {
    const headroom = Math.max(0, perPlatformCapCents - otherClipsEarnedCents);
    amountCents = Math.min(amountCents, headroom);
  }

  return { sumViews, payoutViews, amountCents, payoutPlatform, basePartCents, variablePartCents };
}
