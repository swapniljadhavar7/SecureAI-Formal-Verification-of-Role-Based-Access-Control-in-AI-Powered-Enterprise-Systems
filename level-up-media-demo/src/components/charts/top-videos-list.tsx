import Image from "next/image";
import Link from "next/link";
import { Eye, Heart, Play, ExternalLink } from "lucide-react";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { BrandBadge } from "@/components/campaigns/brand-badge";
import { CreatorAvatar } from "@/components/users/creator-avatar";
import { ViewProvenance } from "@/components/submissions/view-provenance";
import type { TopVideoRow } from "@/lib/analytics";
import { formatAppDate } from "@/lib/timezone";

/**
 * The best-performing posts, ranked. Position is the point of the list, so
 * the rank number carries real weight rather than sitting as decoration --
 * and the thumbnail is the anchor, since these are judged by eye first.
 */
export function TopVideosList({
  videos,
  showCampaign = true,
  detailHrefBase,
}: {
  videos: TopVideoRow[];
  showCampaign?: boolean;
  /** When set, the row links through to the clip breakdown instead of the post. */
  detailHrefBase?: string;
}) {
  if (videos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No approved videos in this window yet.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {videos.map((video, index) => {
        const href =
          detailHrefBase && video.clipGroupId
            ? `${detailHrefBase}/${video.clipGroupId}`
            : video.postUrl;
        const isExternal = href === video.postUrl;

        const inner = (
          <>
            <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
              {index + 1}
            </span>

            <span className="relative flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
              {video.thumbnailUrl ? (
                <Image
                  src={video.thumbnailUrl}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <Play className="size-4 text-muted-foreground" />
              )}
            </span>

            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-2">
                <PlatformIcon platform={video.platform} className="size-4 shrink-0" />
                <span className="truncate text-sm font-medium">{video.caption}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <CreatorAvatar
                  displayName={video.creatorName}
                  avatarUrl={video.creatorAvatarUrl}
                  className="size-4 text-[9px]"
                />
                {video.creatorName}
                {showCampaign && (
                  <>
                    <span>&middot;</span>
                    <BrandBadge
                      logoUrl={video.campaignLogoUrl}
                      brandName={video.campaignBrandName}
                      imageClassName="size-4"
                    />
                  </>
                )}
                <span>&middot;</span>
                {formatAppDate(video.postedAt)}
              </span>
            </span>

            <span className="flex shrink-0 items-center gap-4 text-sm">
              <span className="flex flex-col items-end">
                <span className="flex items-center gap-1.5 font-semibold tabular-nums">
                  <Eye className="size-3.5 text-muted-foreground" />
                  {video.views.toLocaleString()}
                </span>
                <ViewProvenance platform={video.platform} polledAt={video.viewsPolledAt} />
              </span>
              {video.likes !== null && (
                <span className="hidden items-center gap-1.5 tabular-nums text-muted-foreground sm:flex">
                  <Heart className="size-3.5" />
                  {video.likes.toLocaleString()}
                </span>
              )}
              {isExternal && <ExternalLink className="size-3.5 text-muted-foreground" />}
            </span>
          </>
        );

        const className =
          "flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50";

        return (
          <li key={video.submissionId}>
            {isExternal ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
                {inner}
              </a>
            ) : (
              <Link href={href} className={className}>
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
