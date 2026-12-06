import { Badge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS } from "@/lib/platform";
import { getBonusTiers, guaranteedPerVideoCents } from "@/lib/campaign";
import { hasCpm, paysViewBonuses } from "@/lib/pay-structure";
import { formatCents } from "@/lib/money";
import type { PayModel, Platform } from "@/generated/prisma/client";

type Terms = {
  payModel: PayModel;
  cpmCents: number | null;
  basePayCents: number | null;
  tiers: { minViews: number; payoutCents: number }[];
  minViewsThreshold: number;
  minVideosPerMonth: number;
  maxVideosPerMonth: number;
  viewLockDays: number;
  perVideoCapCents: number | null;
  requiredPlatforms: Platform[];
  requiredHashtags: string[];
  captionRequirement: string | null;
  linkInBioRequired: boolean;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-4">
      <span className="text-xs tracking-wide text-muted-foreground uppercase sm:w-44 sm:shrink-0">
        {label}
      </span>
      <div className="text-sm">{children}</div>
    </div>
  );
}

/**
 * The deal in plain terms -- what a video pays, how many are expected, and
 * what has to be true of each post. Shown to a creator at the point they join,
 * so the rules land before they start posting rather than after.
 */
export function CampaignTerms({ campaign }: { campaign: Terms }) {
  // Asking what each model HAS rather than what it is not. The old
  // `payModel !== "CPM_LINEAR"` reading would have shown a flat-rate
  // campaign the bonus explanation and a base pay of $0.
  const { payModel } = campaign;
  // `guaranteedPerVideoCents` reads the entry tier for campaigns whose
  // guarantee still lives in the bonus table rather than its own column.
  const basePay = guaranteedPerVideoCents(campaign);
  const bonuses = paysViewBonuses(payModel) ? getBonusTiers(campaign) : [];
  const cpmPart = hasCpm(payModel) ? (campaign.cpmCents ?? 0) : 0;

  return (
    <div className="flex flex-col rounded-lg border px-4">
      <Row label="What you earn">
        {payModel === "CPM_LINEAR" && (
          <>
            <span className="font-medium">{formatCents(cpmPart)} per 1,000 views</span>
            <p className="mt-1 text-muted-foreground">
              Views are added up across every platform you post the video on, so a video on four
              platforms earns on its combined total.
            </p>
          </>
        )}

        {payModel === "BASE_ONLY" && (
          <>
            <span className="font-medium">{formatCents(basePay)} per video</span>
            <p className="mt-1 text-muted-foreground">
              {bonuses.length > 0 ? (
                <>
                  Guaranteed for every video that goes out and meets the campaign&rsquo;s
                  requirements. A video that reaches one of the bonuses below is worth that amount
                  instead, judged on your single best-performing platform rather than the combined
                  total &mdash; a video with 8,000 views on Instagram and 12,000 on TikTok counts as
                  12,000.
                </>
              ) : (
                <>
                  A flat amount for every video that goes out and meets the campaign&rsquo;s
                  requirements. Views don&rsquo;t change it.
                </>
              )}
            </p>
          </>
        )}

        {payModel === "BASE_PLUS_CPM" && (
          <>
            <span className="font-medium">
              {formatCents(basePay)} per video, plus {formatCents(cpmPart)} per 1,000 views
            </span>
            <p className="mt-1 text-muted-foreground">
              You get the per-video amount whatever the video does, and the view money on top. Views
              are added up across every platform you post it on.
            </p>
          </>
        )}
      </Row>

      {bonuses.length > 0 && (
        <Row label="Bonuses">
          <div className="flex flex-col gap-1">
            {bonuses.map((tier) => (
              <div key={tier.minViews} className="flex items-baseline gap-2">
                <span className="font-medium tabular-nums">{formatCents(tier.payoutCents)}</span>
                <span className="text-muted-foreground">
                  once a video passes {tier.minViews.toLocaleString()} views
                </span>
              </div>
            ))}
            <p className="text-muted-foreground">
              Only the highest bonus you reach applies &mdash; they don&apos;t stack, and a bonus
              replaces the per-video amount rather than adding to it.
            </p>
          </div>
        </Row>
      )}

      <Row label="How often to post">
        <span className="font-medium">
          {campaign.minVideosPerMonth}&ndash;{campaign.maxVideosPerMonth} videos per month
        </span>
        <p className="mt-1 text-muted-foreground">
          {campaign.minVideosPerMonth} is the minimum to stay on the campaign; anything past{" "}
          {campaign.maxVideosPerMonth} in a month won&apos;t be paid.
        </p>
      </Row>

      <Row label="Where to post">
        {campaign.requiredPlatforms.length === 0 ? (
          <span className="text-muted-foreground">Any platform.</span>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {campaign.requiredPlatforms.map((platform) => (
                <span key={platform} className="flex items-center gap-1.5">
                  <PlatformIcon platform={platform} className="size-4" />
                  {PLATFORM_LABELS[platform]}
                </span>
              ))}
            </div>
            <p className="mt-1 text-muted-foreground">
              Every video has to go up on all of these. A video only pays once it&apos;s live and
              approved on each one.
            </p>
          </>
        )}
      </Row>

      <Row label="Minimum views">
        <span className="font-medium tabular-nums">
          {campaign.minViewsThreshold.toLocaleString()}
        </span>
        <span className="text-muted-foreground"> before a video earns anything.</span>
      </Row>

      {campaign.requiredHashtags.length > 0 && (
        <Row label="Required hashtags">
          <div className="flex flex-wrap gap-1.5">
            {campaign.requiredHashtags.map((tag) => (
              <Badge key={tag} variant="secondary">
                #{tag}
              </Badge>
            ))}
          </div>
          <p className="mt-1 text-muted-foreground">
            Every post needs all of them, or it won&apos;t be approved.
          </p>
        </Row>
      )}

      {campaign.captionRequirement && <Row label="Caption">{campaign.captionRequirement}</Row>}

      {campaign.linkInBioRequired && (
        <Row label="Link in bio">
          The campaign link has to stay in your bio while you&apos;re posting for this deal.
        </Row>
      )}

      {campaign.perVideoCapCents !== null && (
        <Row label="Cap per video">
          <span className="font-medium">{formatCents(campaign.perVideoCapCents)}</span>
          <span className="text-muted-foreground"> is the most one video can earn.</span>
        </Row>
      )}

      <Row label="When you get paid">
        Earnings settle {campaign.viewLockDays} days after a video is posted, once view counts stop
        moving. After that the amount is final and shows on your dashboard.
      </Row>
    </div>
  );
}
