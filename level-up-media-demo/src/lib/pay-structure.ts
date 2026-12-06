import type { PayModel } from "@/generated/prisma/client";

/**
 * What a creator is paid, as one value.
 *
 * The same three fields describe a campaign's default pay, each offer on
 * it, and its trial. Keeping one shape is what lets two creators on the
 * same campaign be paid differently without a second payout path: the
 * offer is not a discount on the campaign, it *is* a pay structure, and so
 * is the trial. `resolvePayStructure` picks which one applies.
 *
 * Everything here is pure. The money decision itself lives in
 * `clip-payout.ts`, which consumes these fields.
 */
export type PayStructure = {
  payModel: PayModel;
  /** Cents per thousand views. Null when the model has no CPM part. */
  cpmCents: number | null;
  /** Guaranteed cents per video. Null when the model has no base part. */
  basePayCents: number | null;
  /** View bonuses, for BASE_ONLY. */
  tiers: PayTier[];
};

export type PayTier = { minViews: number; payoutCents: number };

/**
 * Which parts of a pay model are in play.
 *
 * These predicates exist because the codebase used to ask
 * `payModel !== "CPM_LINEAR"` and treat the answer as "tiered". That was
 * true while there were exactly two models and went silently wrong the
 * moment there were more. TypeScript cannot catch it, because the
 * comparison stays valid. So ask what a model *has*, never what it is not.
 */

/** Whether a guaranteed per-video amount is owed before views are counted. */
export function hasBasePay(payModel: PayModel): boolean {
  return payModel === "BASE_ONLY" || payModel === "BASE_PLUS_CPM";
}

export function hasCpm(payModel: PayModel): boolean {
  return payModel === "CPM_LINEAR" || payModel === "BASE_PLUS_CPM";
}

/**
 * Whether view milestones decide the view-driven part of the payout.
 *
 * Only BASE_ONLY pays bonuses, and BASE_PLUS_CPM deliberately does not:
 * its CPM takes that slot. A campaign paying a bonus *and* a CPM would pay
 * twice for the same views, so adding CPM to a base deal replaces the
 * bonus table rather than stacking on it.
 *
 * A BASE_PLUS_CPM structure may still carry rows in `tiers` -- an admin
 * who switches a live campaign over keeps them -- and they are ignored
 * while that model is selected rather than deleted, so switching back
 * restores the deal intact.
 */
export function paysViewBonuses(payModel: PayModel): boolean {
  return payModel === "BASE_ONLY";
}

/**
 * The highest milestone a view count reaches, or null for none.
 *
 * Non-cumulative: a video is worth the one milestone it reached, not the
 * sum of every milestone it passed on the way. The brand publishes these
 * as "$150 at 100k", and a creator at 100k is owed $150, not $235.
 */
export function bonusReachedCents(tiers: PayTier[], views: number): number | null {
  const reached = tiers
    .filter((tier) => tier.minViews <= views)
    .sort((a, b) => b.minViews - a.minViews)[0];
  return reached ? reached.payoutCents : null;
}

/**
 * What a video is worth under a base-pay deal: the guarantee, or the
 * milestone it reached, whichever is more.
 *
 * A bonus *lifts* the video's value rather than adding to it. That is how
 * these deals are written and advertised -- "$35 a video, up to $2,000 at
 * 2M views" means a 2M video pays $2,000, not $2,035 -- and it is what the
 * tier tables already in the database mean, so reading them any other way
 * would quietly reprice every live campaign.
 */
export function baseWithBonusCents(
  basePayCents: number | null,
  tiers: PayTier[],
  views: number,
): number {
  return Math.max(basePayCents ?? 0, bonusReachedCents(tiers, views) ?? 0);
}

/**
 * The per-video rate a structure advertises.
 *
 * Deliberately NOT the same question `computeClipPayout` asks. A campaign
 * converted from the old tiered model can have its guarantee sitting in the
 * lowest row of its bonus table rather than in `basePayCents` -- the
 * migration left the column null wherever filling it in would have changed
 * a payout -- and for those the entry milestone IS the rate the campaign
 * offers. So that is what a human is shown.
 *
 * The money keeps reading `basePayCents` alone, because a null there means
 * "no guarantee is owed below the first milestone", and quietly paying one
 * would reprice live campaigns. Display is generous; payout is literal.
 * The two differ on purpose, and this comment is the reason they are
 * allowed to.
 */
export function advertisedPerVideoCents(
  basePayCents: number | null | undefined,
  tiers: ReadonlyArray<PayTier>,
): number {
  if (basePayCents != null) return basePayCents;
  if (tiers.length === 0) return 0;
  return [...tiers].sort((a, b) => a.minViews - b.minViews)[0].payoutCents;
}

/**
 * What the deal is worth in a month at the campaign's own cap -- the figure
 * the team calls the retainer.
 *
 * Derived, never stored. A retainer was never a fourth pay model: it is
 * what all three already are, a deal that repeats each month, and the
 * monthly figure is the per-video guarantee times the videos the campaign
 * allows.
 *
 * It multiplies `maxVideosPerMonth` and nothing else. A campaign may let a
 * creator post five in a day without allowing 150 in a month -- the daily
 * cap exists so somebody who missed a week can catch up, not as a month's
 * worth to multiply out -- so deriving the month from the day would
 * overstate the commitment by a wide margin.
 *
 * Null when there is no guarantee to multiply: a pure CPM month depends on
 * views, and nobody can promise those.
 */
export function monthlyAtCapCents(
  structure: Pick<PayStructure, "payModel" | "basePayCents">,
  maxVideosPerMonth: number,
): number | null {
  if (!hasBasePay(structure.payModel)) return null;
  if (maxVideosPerMonth <= 0) return 0;
  return (structure.basePayCents ?? 0) * maxVideosPerMonth;
}

/**
 * The advertised range's upper figure, and which column holds it.
 *
 * A campaign stores one top rate, but *which* rate it is depends on the
 * pay model: on a CPM campaign the ladder moves the CPM, and on either
 * base-pay model it moves the guarantee while the CPM (where there is one)
 * stays the campaign's for everybody. Two columns rather than one keeps
 * each figure in the unit it is measured in, so switching a campaign's
 * model can never reinterpret "20" from dollars-per-video into
 * dollars-per-thousand-views.
 *
 * Both functions below are that one rule. They exist so the rule is not
 * written out separately in the form, the save action, the offer sync and
 * the card -- four copies that would disagree the first time anyone
 * changed it.
 */
export function rangeTopColumns(
  payModel: PayModel,
  topCents: number | null | undefined,
): { basePayMaxCents: number | null; cpmCentsMax: number | null } {
  const top = topCents ?? null;
  return payModel === "CPM_LINEAR"
    ? { basePayMaxCents: null, cpmCentsMax: top }
    : { basePayMaxCents: top, cpmCentsMax: null };
}

export function rangeTopCents(pay: {
  payModel: PayModel;
  basePayMaxCents?: number | null;
  cpmCentsMax?: number | null;
}): number | null {
  const top = pay.payModel === "CPM_LINEAR" ? pay.cpmCentsMax : pay.basePayMaxCents;
  return top ?? null;
}

// Labels live in lib/campaign.ts, which owned them first. A second map
// here would be two sources for one enum, and they would drift.

/**
 * The structures a creator could be on, in the order they take precedence.
 *
 * A trial overrides everything while it is running: a creator mid-trial is
 * on trial pay even if they have already been placed on an offer, because
 * being placed is what happens when they pass. After that the offer wins,
 * and the campaign default is the fallback for a creator on neither.
 */
export type PayStructureSources = {
  campaign: PayStructure;
  /** The offer the creator is on, if any. */
  offer: PayStructure | null;
  /** The campaign's trial terms, if it has a trial. */
  trial: PayStructure | null;
  /** Whether the creator is inside the trial right now. */
  inTrial: boolean;
};

export type ResolvedPay = {
  structure: PayStructure;
  /** Which source decided it, for the audit trail and the UI. */
  source: "trial" | "offer" | "campaign";
};

export function resolvePayStructure(sources: PayStructureSources): ResolvedPay {
  if (sources.inTrial && sources.trial) {
    return { structure: sources.trial, source: "trial" };
  }
  if (sources.offer) {
    return { structure: sources.offer, source: "offer" };
  }
  return { structure: sources.campaign, source: "campaign" };
}

/**
 * An offer's tiers fall back to the campaign's.
 *
 * An offer usually differs from the campaign by one dollar amount -- the
 * base pay, or the CPM rate -- and copying the whole bonus table onto every
 * offer to change one number is how those tables drift apart. An empty tier
 * list on an offer therefore means "the campaign's bonuses", not "no
 * bonuses". A structure that genuinely pays no bonuses says so with a
 * payModel that does not pay them.
 */
export function offerStructure(
  offer: {
    payModel: PayModel;
    cpmCents: number | null;
    basePayCents: number | null;
  },
  offerTiers: PayTier[],
  campaignTiers: PayTier[],
): PayStructure {
  return {
    payModel: offer.payModel,
    cpmCents: offer.cpmCents,
    basePayCents: offer.basePayCents,
    tiers: offerTiers.length > 0 ? offerTiers : campaignTiers,
  };
}

/**
 * What a creator earns per video at a given view count, for the figures
 * shown before they sign. Pure, and deliberately the same arithmetic as
 * `computeClipPayout` for the uncapped case; the two must agree.
 */
export function perVideoEstimateCents(structure: PayStructure, views: number): number {
  const { payModel, cpmCents, basePayCents, tiers } = structure;

  if (paysViewBonuses(payModel)) {
    return baseWithBonusCents(basePayCents, tiers, views);
  }

  let cents = hasBasePay(payModel) ? (basePayCents ?? 0) : 0;
  // Whole thousands only, as computeClipPayout does: a part-thousand does
  // not pay, so an estimate that rounded it would overstate the first video.
  if (hasCpm(payModel)) cents += Math.floor(views / 1000) * (cpmCents ?? 0);
  return cents;
}

/**
 * One line describing the pay, for a contract summary or a campaign card.
 * `formatMoney` is injected rather than imported so this stays free of the
 * formatting layer and testable on its own; callers pass `formatCents`.
 */
export function describePay(
  structure: PayStructure,
  formatMoney: (cents: number) => string,
): string {
  const { payModel, cpmCents, basePayCents, tiers } = structure;
  // The advertised reading, not the literal column: a campaign whose
  // guarantee lives in its entry milestone would otherwise describe itself
  // as paying $0.00 a video.
  const guarantee = advertisedPerVideoCents(basePayCents, tiers);
  const base = formatMoney(guarantee);
  const cpm = formatMoney(cpmCents ?? 0);

  switch (payModel) {
    case "BASE_ONLY": {
      const ceiling = tiers.length > 0 ? Math.max(...tiers.map((tier) => tier.payoutCents)) : 0;
      // The ceiling is named because it is the number a creator will hold
      // us to. Saying only the guarantee understates the deal; saying only
      // the ceiling oversells it.
      return ceiling > guarantee
        ? `${base} per video, up to ${formatMoney(ceiling)} as a video reaches each view milestone`
        : `${base} per video`;
    }
    case "BASE_PLUS_CPM":
      return `${base} per video, plus ${cpm} per 1,000 views`;
    case "CPM_LINEAR":
      return `${cpm} per 1,000 views`;
  }
}
