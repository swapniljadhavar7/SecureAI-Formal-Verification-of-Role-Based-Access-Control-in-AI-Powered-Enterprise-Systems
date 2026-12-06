import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CampaignTerms } from "@/components/campaigns/campaign-terms";
import { AddAccountForm } from "@/components/accounts/add-account-form";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS, PLATFORM_OPTIONS } from "@/lib/platform";
import type { Platform } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

const ALL_PLATFORMS = PLATFORM_OPTIONS.map(([platform]) => platform);

/**
 * Where a creator lands the moment they're accepted: the deal spelled out, and
 * the one thing they have to do before they can start earning -- link an
 * account per platform so their posts get picked up automatically.
 */
export default async function CampaignOnboardingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user) {
    redirect(`/login?callbackUrl=/creator/campaigns/${id}/start`);
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { tiers: { select: { minViews: true, payoutCents: true } } },
  });
  if (!campaign) notFound();

  const enrollment = await prisma.campaignEnrollment.findUnique({
    where: { campaignId_userId: { campaignId: id, userId: session.user.id } },
  });

  // Only an accepted creator has anything to set up here.
  if (!enrollment || enrollment.status !== "APPROVED") {
    redirect(`/creator/campaigns/${id}`);
  }

  const accounts = await prisma.linkedAccount.findMany({
    where: { campaignId: id, userId: session.user.id, removedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const linkedPlatforms = new Set(accounts.map((a) => a.platform));
  const neededPlatforms: Platform[] =
    campaign.requiredPlatforms.length > 0 ? campaign.requiredPlatforms : ALL_PLATFORMS;
  const missingPlatforms = neededPlatforms.filter((p) => !linkedPlatforms.has(p));
  const allLinked = missingPlatforms.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Badge variant="success" className="self-start">
          You&apos;re accepted
        </Badge>
        <BrandBadge
          logoUrl={campaign.logoUrl}
          brandName={campaign.brandName}
          className="text-h3"
          imageClassName="size-10"
        />
        <p className="max-w-2xl text-muted-foreground">
          Here&apos;s how this campaign works and what you need to set up. Once your accounts are
          linked, everything you post is picked up automatically &mdash; you never submit a video by
          hand.
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
            1
          </span>
          <h2 className="text-h4">The deal</h2>
        </div>
        <CampaignTerms campaign={campaign} />
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <span
            className={`flex size-6 items-center justify-center rounded-full text-xs font-medium ${
              allLinked
                ? "bg-success text-success-foreground"
                : "bg-primary text-primary-foreground"
            }`}
          >
            {allLinked ? <Check className="size-3.5" /> : "2"}
          </span>
          <h2 className="text-h4">Link your accounts</h2>
        </div>

        {accounts.length > 0 && (
          <div className="flex flex-col gap-4">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between gap-4 rounded-lg border p-4"
              >
                <div className="flex items-center gap-2">
                  <PlatformIcon platform={account.platform} className="size-5" />
                  <span className="text-sm font-medium">{PLATFORM_LABELS[account.platform]}</span>
                  <span className="text-sm text-muted-foreground">@{account.handle}</span>
                </div>
                <Badge variant={account.verified ? "success" : "secondary"}>
                  {account.verified ? "Verified" : "Waiting on verification"}
                </Badge>
              </div>
            ))}
          </div>
        )}

        {missingPlatforms.length > 0 ? (
          <AddAccountForm
            key={missingPlatforms.join(",")}
            campaignId={campaign.id}
            allowedPlatforms={missingPlatforms}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Every platform this campaign needs is linked. Nothing else to do &mdash; start posting.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
            3
          </span>
          <h2 className="text-h4">Start posting</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href="/creator/submissions" />}>
            See your tracked videos
            <ArrowRight className="size-3.5" />
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/creator/campaigns/${campaign.id}`} />}
          >
            Campaign details
          </Button>
        </div>
      </section>
    </div>
  );
}
