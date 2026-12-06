import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Play } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CpmBadge } from "@/components/campaigns/cpm-badge";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { Badge } from "@/components/ui/badge";
import { getCreatorCampaignVideos } from "@/lib/campaign-performance-server";
import { effectiveCpmCents, type Video } from "@/lib/campaign-performance";
import { PLATFORM_LABELS } from "@/lib/platform";
import { formatCents } from "@/lib/money";
import { formatViewsCompact } from "@/lib/insights";
import { formatAppDate } from "@/lib/timezone";

export const dynamic = "force-dynamic";

const STATUS: Record<
  Video["status"],
  { label: string; variant: "success" | "secondary" | "destructive" }
> = {
  approved: { label: "Approved", variant: "success" },
  pending: { label: "Waiting for review", variant: "secondary" },
  rejected: { label: "Rejected", variant: "destructive" },
};

/**
 * One creator's posting history on one campaign: every video, its platforms
 * side by side with their own views, the total, what it earned and its CPM.
 */
export default async function CampaignCreatorHistoryPage({
  params,
}: {
  params: Promise<{ id: string; userId: string }>;
}) {
  const { id, userId } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    select: { id: true, brandName: true, logoUrl: true },
  });
  if (!campaign) notFound();

  const { creator, videos } = await getCreatorCampaignVideos(id, userId);
  if (!creator) notFound();

  const counted = videos.filter((v) => v.status === "approved");
  const views = counted.reduce((sum, v) => sum + v.views, 0);
  const earned = videos.reduce((sum, v) => sum + v.earnedCents, 0);

  return (
    <div className="flex flex-col gap-8">
      <Link
        href={`/admin/campaigns/${id}/creators`}
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> All creators on {campaign.brandName}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <CreatorAvatar
            displayName={creator.displayName}
            avatarUrl={creator.avatarUrl}
            className="size-12 text-sm"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-h3 break-words">{creator.displayName}</h1>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <span className="break-all">{creator.email}</span>
              <span aria-hidden>&middot;</span>
              <Link
                href={`/admin/creators/${creator.id}`}
                className="underline-offset-4 hover:underline"
              >
                Creator profile
              </Link>
            </p>
          </div>
        </div>
        <BrandBadge logoUrl={campaign.logoUrl} brandName={campaign.brandName} />
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile label="Unique videos" value={videos.filter((v) => v.status !== "rejected").length}>
          {counted.length} approved
        </Tile>
        <Tile label="Views" value={formatViewsCompact(views)}>
          on approved videos
        </Tile>
        <Tile label="Earned" value={formatCents(earned)} />
        <Tile
          label="Effective CPM"
          value={<CpmBadge cpmCents={effectiveCpmCents(earned, views)} className="text-sm" />}
        >
          per 1,000 views
        </Tile>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-h4">Posting history ({videos.length})</h2>
        {videos.length === 0 ? (
          <p className="text-sm text-muted-foreground">No videos for this campaign yet.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {videos.map((video) => (
              <li
                key={video.key}
                className="flex flex-col gap-4 rounded-xl bg-card p-4 shadow-card ring-1 ring-foreground/10 sm:flex-row"
              >
                <div className="relative aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {video.thumbnailUrl ? (
                    <Image
                      src={video.thumbnailUrl}
                      alt=""
                      fill
                      sizes="96px"
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <Play
                      className="absolute inset-0 m-auto size-6 text-muted-foreground"
                      aria-hidden
                    />
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="font-medium break-words">{video.caption ?? "(no caption)"}</p>
                      <p className="text-xs text-muted-foreground">
                        Posted{" "}
                        {formatAppDate(video.postedAt, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {video.platforms.length > 1 && ` · on ${video.platforms.length} platforms`}
                      </p>
                    </div>
                    <Badge variant={STATUS[video.status].variant}>
                      {STATUS[video.status].label}
                    </Badge>
                  </div>

                  <ul className="flex flex-wrap gap-2">
                    {video.platforms.map((p) => (
                      <li key={p.submissionId}>
                        <a
                          href={p.postUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open on ${PLATFORM_LABELS[p.platform]}`}
                          className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs tabular-nums transition-colors hover:bg-muted"
                        >
                          <PlatformIcon platform={p.platform} className="size-3.5" />
                          {p.views.toLocaleString("en-US")}
                          <ExternalLink className="size-3 text-muted-foreground" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>

                  <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <div className="flex items-baseline gap-1.5">
                      <dt className="text-muted-foreground">Total views</dt>
                      <dd className="font-medium tabular-nums">
                        {video.views.toLocaleString("en-US")}
                      </dd>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <dt className="text-muted-foreground">Earned</dt>
                      <dd className="font-medium tabular-nums">{formatCents(video.earnedCents)}</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <dt className="text-muted-foreground">CPM</dt>
                      <dd>
                        <CpmBadge cpmCents={video.cpmCents} />
                      </dd>
                    </div>
                  </dl>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Tile({
  label,
  value,
  children,
}: {
  label: string;
  value: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-card p-4 shadow-card ring-1 ring-foreground/10">
      <span className="text-overline text-muted-foreground">{label}</span>
      <span className="text-h4 tabular-nums">{value}</span>
      {children && <span className="text-xs text-muted-foreground">{children}</span>}
    </div>
  );
}
