import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { AtSign } from "lucide-react";
import { AddAccountForm } from "@/components/accounts/add-account-form";
import { RemoveAccountButton } from "@/components/accounts/remove-account-button";
import { ClearFiltersAction, EmptyState } from "@/components/ui/empty-state";
import { ListSearch } from "@/components/ui/list-search";
import { matchesSearch, parseSearch } from "@/lib/list-search";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { PLATFORM_OPTIONS } from "@/lib/platform";
import type { LinkedAccount, Platform } from "@/generated/prisma/client";

const ALL_PLATFORMS = PLATFORM_OPTIONS.map(([platform]) => platform);

export default async function CreatorAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = parseSearch((await searchParams).q);
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/creator/accounts");
  }

  const [enrollments, accounts] = await Promise.all([
    prisma.campaignEnrollment.findMany({
      where: { userId: session.user.id, status: { in: ["APPLIED", "APPROVED"] } },
      include: {
        campaign: {
          select: { id: true, brandName: true, logoUrl: true, requiredPlatforms: true },
        },
      },
      orderBy: { appliedAt: "desc" },
    }),
    prisma.linkedAccount.findMany({
      where: { userId: session.user.id, removedAt: null },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const accountsByCampaign = new Map<string, LinkedAccount[]>();
  for (const account of accounts) {
    const list = accountsByCampaign.get(account.campaignId) ?? [];
    list.push(account);
    accountsByCampaign.set(account.campaignId, list);
  }

  // A creator's own campaigns and accounts, already loaded in full. A brand
  // that matches shows its whole campaign; otherwise only the accounts whose
  // handle or platform matches. The add-account forms still work from every
  // account, so a search never makes a linked platform look free.
  const accountMatches = (account: LinkedAccount) =>
    matchesSearch(q, account.handle, account.platform);
  const visible = enrollments.flatMap((enrollment) => {
    const all = accountsByCampaign.get(enrollment.campaign.id) ?? [];
    if (matchesSearch(q, enrollment.campaign.brandName)) return [{ enrollment, shown: all }];
    const shown = all.filter(accountMatches);
    return shown.length > 0 ? [{ enrollment, shown }] : [];
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-h3">Linked accounts</h1>
        <p className="text-muted-foreground">
          Each campaign needs its own dedicated account per platform. Once an admin verifies it, you
          can submit videos posted from it.
        </p>
      </div>

      <p className="text-sm text-muted-foreground">
        Your own profile &mdash; picture, niches, and the rest &mdash; lives in{" "}
        <Link href="/creator/settings" className="underline underline-offset-4">
          settings
        </Link>
        . This page is just the accounts you post from.
      </p>

      {enrollments.length > 0 && (
        <ListSearch placeholder="Brand, handle or platform" label="Search your accounts" />
      )}

      {enrollments.length === 0 ? (
        <EmptyState
          icon={AtSign}
          title="Nothing to link yet"
          description="Accounts are linked per campaign, so this fills in once you're on one. Find a campaign to apply to first."
          action={
            <Button size="sm" nativeButton={false} render={<Link href="/creator/campaigns" />}>
              Browse campaigns
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          kind="no-results"
          title={`Nothing matches “${q}”`}
          description="Search covers campaign brands, your handles and their platforms."
          action={<ClearFiltersAction href="/creator/accounts" />}
        />
      ) : (
        <div className="stagger-in flex flex-col gap-8">
          {visible.map(({ enrollment, shown }) => {
            const campaignAccounts = accountsByCampaign.get(enrollment.campaign.id) ?? [];
            const linkedPlatforms = new Set(campaignAccounts.map((a) => a.platform));
            const candidatePlatforms: Platform[] =
              enrollment.campaign.requiredPlatforms.length > 0
                ? enrollment.campaign.requiredPlatforms
                : ALL_PLATFORMS;
            const allowedPlatforms = candidatePlatforms.filter((p) => !linkedPlatforms.has(p));

            return (
              <div key={enrollment.campaign.id} className="flex flex-col gap-4">
                <BrandBadge
                  logoUrl={enrollment.campaign.logoUrl}
                  brandName={enrollment.campaign.brandName}
                  className="text-lg font-medium"
                  imageClassName="size-8"
                />

                {shown.length > 0 && (
                  <div className="flex flex-col gap-4">
                    {shown.map((account) => (
                      <div key={account.id} className="flex flex-col gap-3 rounded-lg border p-4">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="flex min-w-0 flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <PlatformIcon platform={account.platform} className="size-5" />
                              <Badge variant={account.verified ? "success" : "secondary"}>
                                {account.verified ? "Verified" : "Pending verification"}
                              </Badge>
                            </div>
                            <a
                              href={account.profileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm break-all text-muted-foreground underline underline-offset-4"
                            >
                              @{account.handle}
                            </a>
                          </div>
                          <RemoveAccountButton accountId={account.id} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {allowedPlatforms.length > 0 ? (
                  <AddAccountForm
                    // Remounts (instead of leaving the Select's uncontrolled
                    // defaultValue to silently go stale) whenever a platform
                    // gets linked and drops out of the allowed set.
                    key={allowedPlatforms.join(",")}
                    campaignId={enrollment.campaign.id}
                    allowedPlatforms={allowedPlatforms}
                  />
                ) : (
                  campaignAccounts.length === 0 && (
                    <p className="text-sm text-muted-foreground">No accounts linked yet.</p>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
