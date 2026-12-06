import type { Platform, SubStatus } from "@/generated/prisma/client";

/**
 * How each creator on a campaign is performing, and what their views cost.
 *
 * Pure: `campaign-performance-server.ts` reads the rows. A *video* is one
 * clip -- the same video posted to Instagram, TikTok and YouTube is one
 * video, its views summed across all three. A manually submitted post with
 * no clip group is a video on its own.
 *
 * Effective CPM is what the creator earned on the campaign per thousand
 * views their approved videos have now: earned ÷ views × 1,000. It's the
 * campaign's real cost per thousand views delivered, whatever the pay
 * model. Under $3 is good, $10 and over is bad.
 */

export type PostRow = {
  id: string;
  userId: string;
  clipGroupId: string | null;
  platform: Platform;
  status: SubStatus;
  postedAt: Date;
  postUrl: string;
  caption: string | null;
  thumbnailUrl: string | null;
  /** The latest polled count for this one post, 0 if never polled. */
  views: number;
};

export type EarningRow = { userId: string; clipGroupId: string; amountCents: number };

export type CreatorRef = {
  id: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
};

/** One platform's copy of a video. */
export type VideoPlatform = {
  submissionId: string;
  platform: Platform;
  status: SubStatus;
  views: number;
  postUrl: string;
};

export type VideoStatus = "approved" | "pending" | "rejected";

export type Video = {
  key: string;
  userId: string;
  caption: string | null;
  thumbnailUrl: string | null;
  postedAt: Date;
  status: VideoStatus;
  platforms: VideoPlatform[];
  /** Summed across every platform it went out on. */
  views: number;
  earnedCents: number;
  /** Per thousand views, in cents; null with no views yet. */
  cpmCents: number | null;
};

export type CreatorPerformance = {
  creator: CreatorRef;
  /** Unique videos, rejected ones left out. */
  videos: number;
  approvedVideos: number;
  pendingVideos: number;
  /** Views on approved videos, every platform summed. */
  views: number;
  /** Per approved video; null with none. */
  avgViews: number | null;
  earnedCents: number;
  cpmCents: number | null;
  lastPostedAt: Date | null;
};

export type CampaignTotals = {
  videos: number;
  approvedVideos: number;
  views: number;
  avgViews: number | null;
  earnedCents: number;
  cpmCents: number | null;
  creatorsPosting: number;
  creatorsNotPosted: number;
};

export type NotPosted = { creator: CreatorRef; approvedAt: Date | null };

export type CampaignPerformance = {
  totals: CampaignTotals;
  /** Creators who have posted, most views first. */
  posting: CreatorPerformance[];
  /** Approved onto the campaign, no video yet, longest waiting first. */
  notPosted: NotPosted[];
};

/** Below this is good value; at or above BAD it isn't. Cents per thousand views. */
export const CPM_GOOD_BELOW_CENTS = 300;
export const CPM_BAD_FROM_CENTS = 1000;

export type CpmBand = "good" | "ok" | "bad";

export function cpmBand(cpmCents: number | null): CpmBand | null {
  if (cpmCents === null) return null;
  if (cpmCents < CPM_GOOD_BELOW_CENTS) return "good";
  if (cpmCents >= CPM_BAD_FROM_CENTS) return "bad";
  return "ok";
}

/** Cents per thousand views, or null when there are no views to divide by. */
export function effectiveCpmCents(earnedCents: number, views: number): number | null {
  return views > 0 ? Math.round((earnedCents * 1000) / views) : null;
}

function videoStatus(statuses: SubStatus[]): VideoStatus {
  if (statuses.includes("APPROVED")) return "approved";
  if (statuses.every((s) => s === "REJECTED")) return "rejected";
  return "pending";
}

/** Posts → videos, newest first. Earnings are matched on the clip. */
export function groupVideos(posts: PostRow[], earnings: EarningRow[]): Video[] {
  const earnedByClip = new Map<string, number>();
  for (const e of earnings)
    earnedByClip.set(e.clipGroupId, (earnedByClip.get(e.clipGroupId) ?? 0) + e.amountCents);

  const byKey = new Map<string, PostRow[]>();
  for (const post of posts) {
    const key = post.clipGroupId ?? `sub:${post.id}`;
    const list = byKey.get(key) ?? [];
    list.push(post);
    byKey.set(key, list);
  }

  const videos: Video[] = [];
  for (const [key, group] of byKey) {
    const first = [...group].sort((a, b) => a.postedAt.getTime() - b.postedAt.getTime())[0];
    const status = videoStatus(group.map((p) => p.status));
    const views = group.reduce((sum, p) => sum + p.views, 0);
    const earnedCents = first.clipGroupId ? (earnedByClip.get(first.clipGroupId) ?? 0) : 0;
    videos.push({
      key,
      userId: first.userId,
      caption: group.find((p) => p.caption)?.caption ?? null,
      thumbnailUrl: group.find((p) => p.thumbnailUrl)?.thumbnailUrl ?? null,
      postedAt: first.postedAt,
      status,
      platforms: group
        .map((p) => ({
          submissionId: p.id,
          platform: p.platform,
          status: p.status,
          views: p.views,
          postUrl: p.postUrl,
        }))
        .sort((a, b) => b.views - a.views),
      views,
      earnedCents,
      cpmCents: status === "approved" ? effectiveCpmCents(earnedCents, views) : null,
    });
  }
  return videos.sort((a, b) => b.postedAt.getTime() - a.postedAt.getTime());
}

/**
 * The whole campaign: totals, creators who post, and approved creators who
 * haven't yet. Creators appear in `posting` if they have any video that
 * wasn't rejected -- including someone since removed from the campaign,
 * whose videos still cost money.
 */
export function campaignPerformance(input: {
  posts: PostRow[];
  earnings: EarningRow[];
  creators: CreatorRef[];
  /** Approved enrollments: who's on the campaign now, and since when. */
  approved: { userId: string; approvedAt: Date | null }[];
}): CampaignPerformance {
  const creatorById = new Map(input.creators.map((c) => [c.id, c]));
  const videos = groupVideos(input.posts, input.earnings).filter((v) => v.status !== "rejected");

  // Earnings belong to the creator even if a clip's posts are gone or rejected now.
  const earnedByUser = new Map<string, number>();
  for (const e of input.earnings)
    earnedByUser.set(e.userId, (earnedByUser.get(e.userId) ?? 0) + e.amountCents);

  const byUser = new Map<string, Video[]>();
  for (const v of videos) {
    const list = byUser.get(v.userId) ?? [];
    list.push(v);
    byUser.set(v.userId, list);
  }

  const posting: CreatorPerformance[] = [];
  for (const [userId, mine] of byUser) {
    const creator = creatorById.get(userId);
    if (!creator) continue;
    const approved = mine.filter((v) => v.status === "approved");
    const views = approved.reduce((sum, v) => sum + v.views, 0);
    const earnedCents = earnedByUser.get(userId) ?? 0;
    posting.push({
      creator,
      videos: mine.length,
      approvedVideos: approved.length,
      pendingVideos: mine.length - approved.length,
      views,
      avgViews: approved.length > 0 ? Math.round(views / approved.length) : null,
      earnedCents,
      cpmCents: effectiveCpmCents(earnedCents, views),
      lastPostedAt: mine.reduce<Date | null>(
        (latest, v) => (latest === null || v.postedAt > latest ? v.postedAt : latest),
        null,
      ),
    });
  }
  posting.sort(
    (a, b) =>
      b.views - a.views ||
      b.videos - a.videos ||
      a.creator.displayName.localeCompare(b.creator.displayName),
  );

  const notPosted: NotPosted[] = input.approved
    .filter((a) => !byUser.has(a.userId) && creatorById.has(a.userId))
    .map((a) => ({ creator: creatorById.get(a.userId)!, approvedAt: a.approvedAt }))
    .sort((a, b) => (a.approvedAt?.getTime() ?? 0) - (b.approvedAt?.getTime() ?? 0));

  const approvedVideos = videos.filter((v) => v.status === "approved");
  const views = approvedVideos.reduce((sum, v) => sum + v.views, 0);
  const earnedCents = input.earnings.reduce((sum, e) => sum + e.amountCents, 0);
  return {
    totals: {
      videos: videos.length,
      approvedVideos: approvedVideos.length,
      views,
      avgViews: approvedVideos.length > 0 ? Math.round(views / approvedVideos.length) : null,
      earnedCents,
      cpmCents: effectiveCpmCents(earnedCents, views),
      creatorsPosting: posting.length,
      creatorsNotPosted: notPosted.length,
    },
    posting,
    notPosted,
  };
}
