import { CampaignStatus, PayModel } from "@/generated/prisma/client";
import { formatCents, formatCentsCompact } from "@/lib/money";
import { advertisedPerVideoCents, rangeTopCents } from "@/lib/pay-structure";

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  PAUSED: "Paused",
  ENDED: "Ended",
};

export const CAMPAIGN_STATUS_OPTIONS = Object.entries(CAMPAIGN_STATUS_LABELS) as [
  CampaignStatus,
  string,
][];

export const PAY_MODEL_LABELS: Record<PayModel, string> = {
  CPM_LINEAR: "CPM",
  BASE_ONLY: "Base pay",
  BASE_PLUS_CPM: "Base + CPM",
};

export const PAY_MODEL_OPTIONS = Object.entries(PAY_MODEL_LABELS) as [PayModel, string][];

/** Just the two fields a guarantee can be read from. */
type PayRates = {
  basePayCents?: number | null;
  tiers: ReadonlyArray<{ minViews: number; payoutCents: number }>;
};

type PayInfo = PayRates & {
  payModel: PayModel;
  cpmCents: number | null;
};

/** The advertised range's upper figures, which live on the campaign only. */
type PayRange = {
  basePayMaxCents?: number | null;
  cpmCentsMax?: number | null;
};

/**
 * The guaranteed per-video amount, falling back to the entry tier.
 *
 * Campaigns that predate `basePayCents` carry their guarantee as the lowest
 * row of the bonus table instead -- that is what the old TIERED model was --
 * and the migration to three models deliberately left the column null
 * wherever filling it in would have changed a payout. So the entry tier is
 * still the right answer for those, and reading it here is what keeps their
 * cards showing a rate rather than $0.
 */
export function guaranteedPerVideoCents(pay: PayRates): number {
  return advertisedPerVideoCents(pay.basePayCents, pay.tiers);
}

/** The one number that represents a pay structure on a card, and its unit. */
type RateUnit = "CPM" | "/vid";

function rateOf(pay: PayInfo): { cents: number; unit: RateUnit } {
  switch (pay.payModel) {
    case "CPM_LINEAR":
      return { cents: pay.cpmCents ?? 0, unit: "CPM" };
    case "BASE_ONLY":
    case "BASE_PLUS_CPM":
      // The guaranteed per-video amount. For BASE_PLUS_CPM the CPM rides on
      // top and for BASE_ONLY a bonus can lift it, so the card understates
      // rather than overstates -- the right way round for a figure a
      // creator will hold us to.
      return { cents: guaranteedPerVideoCents(pay), unit: "/vid" };
  }
}

export type OfferRate = PayInfo & { rank: number; basePayCents: number | null };

const withUnit = (cents: number, unit: RateUnit) =>
  `${formatCentsCompact(cents)}${unit === "CPM" ? " CPM" : unit}`;

/**
 * Compact "how much it pays" for a card: `$2 CPM`, `$35/vid`, or a range
 * `$15-$20/vid`.
 *
 * The range comes from the campaign's own two figures when they are set,
 * because that is the promise an admin typed when they created it. Where
 * they are not set -- every campaign created before the range existed --
 * it falls back to the offer ladder: the bottom-ranked offer is the low end
 * and rank 1 the high end.
 *
 * Those two cannot disagree: `saveOffer` refuses an offer outside a
 * campaign's stated range, so there is no state in which the card promises
 * one thing and an offer pays another.
 *
 * Offers whose units differ (one flat, one CPM) have no sensible range
 * between them, so the campaign's own rate is shown instead of inventing
 * one.
 */
export function getPayRateLabel(campaign: PayInfo & PayRange, offers: OfferRate[] = []): string {
  const base = rateOf(campaign);
  const top = rangeTopCents(campaign);

  if (top !== null && top > base.cents) {
    return `${formatCentsCompact(base.cents)}-${withUnit(top, base.unit)}`;
  }

  const live = offers.filter((offer) => rateOf(offer).cents > 0);
  if (live.length >= 2) {
    const units = new Set(live.map((offer) => rateOf(offer).unit));
    if (units.size === 1) {
      const amounts = live.map((offer) => rateOf(offer).cents);
      const low = Math.min(...amounts);
      const high = Math.max(...amounts);
      const unit = rateOf(live[0]).unit;
      if (low !== high) {
        return `${formatCentsCompact(low)}-${withUnit(high, unit)}`;
      }
      return withUnit(low, unit);
    }
  }

  return withUnit(base.cents, base.unit);
}

/**
 * Estimated monthly earning potential, for sorting deals against each other.
 * Base-pay deals: the guaranteed per-video rate times the campaign's own
 * max videos a month. CPM deals have no video count to multiply against, so
 * their CPM cents are used as a rough ranking proxy instead of a true
 * dollar figure.
 */
export function getEstimatedMonthlyPayCents(
  campaign: PayInfo & { maxVideosPerMonth: number },
): number {
  if (campaign.payModel === "CPM_LINEAR") {
    return campaign.cpmCents ?? 0;
  }
  return guaranteedPerVideoCents(campaign) * campaign.maxVideosPerMonth;
}

/**
 * Every bonus milestone above the guarantee.
 *
 * A row at or below the guaranteed amount is not a bonus -- it is the
 * guarantee restated, which is how the old tier tables carried it -- so
 * showing it as a bonus would promise a creator extra money for reaching a
 * number that pays them exactly what they already get.
 */
export function getBonusTiers(pay: PayRates): { minViews: number; payoutCents: number }[] {
  const guarantee = guaranteedPerVideoCents(pay);
  return [...pay.tiers]
    .sort((a, b) => a.minViews - b.minViews)
    .filter((tier) => tier.payoutCents > guarantee);
}

/**
 * Fuller "how much this pays" line for the campaign detail view. The low
 * end assumes a baseline of 30 videos/month (roughly one a day) rather than
 * the campaign's configured minimum, which is usually a much lower floor
 * and understates realistic earnings -- clamped to the campaign's max so
 * the range never inverts for low-volume deals.
 */
export function getPayRangeLabel(campaign: PayInfo & { maxVideosPerMonth: number }): string {
  if (campaign.payModel === "CPM_LINEAR") {
    return `${formatCents(campaign.cpmCents ?? 0)} per 1,000 views`;
  }
  const rate = guaranteedPerVideoCents(campaign);
  const baselineVideos = Math.min(30, campaign.maxVideosPerMonth);
  const min = rate * baselineVideos;
  const max = rate * campaign.maxVideosPerMonth;
  return `${formatCents(min)} - ${formatCents(max)} monthly (${formatCentsCompact(rate)}/video)`;
}
