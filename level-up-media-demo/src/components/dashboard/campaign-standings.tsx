import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { formatCents } from "@/lib/money";
import { formatViewsCompact } from "@/lib/insights";
import type { CampaignStanding } from "@/lib/creator-earnings";

/**
 * What each campaign has actually done for them: videos posted, views
 * counted, money earned, and how much of it is still settling.
 */
export function CampaignStandings({ standings }: { standings: CampaignStanding[] }) {
  if (standings.length === 0) {
    return (
      <EmptyState
        icon={Megaphone}
        title="You're not on a campaign yet"
        description="Campaigns are where the money comes from. Browse what's open and apply -- most take a day to hear back."
        action={
          <Button nativeButton={false} render={<Link href="/creator/campaigns" />}>
            Browse campaigns
          </Button>
        }
        className="min-h-0 md:min-h-0"
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {standings.map((c) => (
        <li key={c.campaignId}>
          <Link
            href={`/creator/campaigns/${c.campaignId}`}
            className="group flex h-full flex-col gap-4 rounded-xl bg-card p-4 shadow-card ring-1 ring-foreground/10 transition-colors hover:bg-muted/40"
          >
            <div className="flex items-center justify-between gap-3">
              <BrandBadge brandName={c.brandName} logoUrl={c.logoUrl} />
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <p className="text-h3 tabular-nums">{formatCents(c.earnedCents)}</p>
              <p className="text-sm text-muted-foreground">
                earned
                {c.settlingCents > 0 && ` · ${formatCents(c.settlingCents)} still counting`}
              </p>
            </div>

            <dl className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-sm">
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Videos</dt>
                <dd className="font-medium tabular-nums">{c.videos}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Views</dt>
                <dd className="font-medium tabular-nums">{formatViewsCompact(c.viewsCounted)}</dd>
              </div>
              {c.awaitingReview > 0 && (
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Awaiting review</dt>
                  <dd className="font-medium tabular-nums">{c.awaitingReview}</dd>
                </div>
              )}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
