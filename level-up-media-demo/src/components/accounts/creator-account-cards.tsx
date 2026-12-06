import Link from "next/link";
import { AtSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { RankBadge } from "@/components/rank/rank-badge";
import { AccountVerifyToggle } from "@/components/accounts/account-verify-toggle";
import { EditAccountDialog } from "@/components/accounts/edit-account-dialog";
import { AdminRemoveAccountButton } from "@/components/accounts/admin-remove-account-button";
import { PLATFORM_LABELS } from "@/lib/platform";
import type {
  CreatorRank,
  LinkedAccount,
  Platform,
  UgcExperience,
  ViewsGenerated,
} from "@/generated/prisma/client";

export type AccountCardRow = LinkedAccount & {
  user: {
    id: string;
    displayName: string;
    email: string;
    avatarUrl: string | null;
    ugcExperience: UgcExperience | null;
    viewsGenerated: ViewsGenerated | null;
  };
  campaign: { brandName: string; logoUrl: string | null };
};

/**
 * One card per creator holding every account they've linked, instead of one
 * row per account. Verifying is per-person work -- you're deciding whether
 * this creator owns these handles -- and a flat list of everyone's links
 * forces you to re-read who each row belongs to on every line.
 *
 * The platform mark is the link to the profile, so checking an account is a
 * single click on an unmistakable target.
 */
export function CreatorAccountCards({
  accounts,
  ranks,
  showCampaign = true,
  emptyMessage = "Accounts appear here as soon as a creator links one. Each needs a quick check that the handle is really theirs.",
}: {
  accounts: AccountCardRow[];
  /** Each creator's rank, by user id. */
  ranks?: Map<string, CreatorRank>;
  showCampaign?: boolean;
  emptyMessage?: string;
}) {
  if (accounts.length === 0) {
    return (
      <EmptyState
        icon={AtSign}
        title="No accounts to verify"
        description={emptyMessage}
      />
    );
  }

  const byCreator = new Map<string, AccountCardRow[]>();
  for (const account of accounts) {
    const list = byCreator.get(account.userId) ?? [];
    list.push(account);
    byCreator.set(account.userId, list);
  }

  // Anyone with something still unverified floats up -- that's the queue.
  const groups = [...byCreator.values()].sort((a, b) => {
    const pendingA = a.filter((x) => !x.verified && !x.removedAt).length;
    const pendingB = b.filter((x) => !x.verified && !x.removedAt).length;
    if (pendingA !== pendingB) return pendingB - pendingA;
    return a[0].user.displayName.localeCompare(b[0].user.displayName);
  });

  return (
    <div className="stagger-in flex flex-col gap-4">
      {groups.map((group) => {
        const creator = group[0].user;
        const awaiting = group.filter((a) => !a.verified && !a.removedAt).length;

        return (
          <div key={creator.id} className="flex flex-col gap-4 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <CreatorAvatar
                  displayName={creator.displayName}
                  avatarUrl={creator.avatarUrl}
                />
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/creators/${creator.id}`}
                      className="font-medium break-words underline-offset-4 hover:underline"
                    >
                      {creator.displayName}
                    </Link>
                    <RankBadge rank={ranks?.get(creator.id) ?? "ROOKIE"} />
                  </div>
                  <span className="text-sm break-all text-muted-foreground">{creator.email}</span>
                </div>
              </div>
              {awaiting > 0 && (
                <Badge variant="secondary">{awaiting} to verify</Badge>
              )}
            </div>

            <div className="flex flex-col divide-y border-t">
              {group.map((account) => (
                <div
                  key={account.id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                    account.removedAt ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <a
                      href={account.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open @${account.handle} on ${PLATFORM_LABELS[account.platform as Platform]}`}
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors hover:bg-muted"
                    >
                      <PlatformIcon
                        platform={account.platform as Platform}
                        className="size-5"
                      />
                    </a>
                    <div className="flex min-w-0 flex-col">
                      <a
                        href={account.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate text-sm font-medium underline-offset-4 hover:underline"
                      >
                        @{account.handle}
                      </a>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {PLATFORM_LABELS[account.platform as Platform]}
                        {showCampaign && (
                          <>
                            <span>&middot;</span>
                            <BrandBadge
                              logoUrl={account.campaign.logoUrl}
                              brandName={account.campaign.brandName}
                              imageClassName="size-4"
                            />
                          </>
                        )}
                        {account.removedAt && (
                          <>
                            <span>&middot;</span>
                            <span>Removed</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!account.removedAt && (
                      <AccountVerifyToggle
                        accountId={account.id}
                        verified={account.verified}
                      />
                    )}
                    <EditAccountDialog
                      accountId={account.id}
                      handle={account.handle}
                      profileUrl={account.profileUrl}
                    />
                    {!account.removedAt && (
                      <AdminRemoveAccountButton accountId={account.id} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
