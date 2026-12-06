import { prisma } from "@/lib/prisma";
import { localDateKey } from "@/lib/time";
import { timezoneAbbreviation, toZonedLocal, zonedParts } from "@/lib/timezone";
import { countryCodeFor, countryName } from "@/lib/geo";
import type { HeatmapGrid } from "@/components/charts/activity-heatmap";
import type { PostingGridData } from "@/components/charts/posting-grid";
import type { Platform } from "@/generated/prisma/client";

export { resolveDateRange, type DateRangeKey } from "@/lib/date-range";

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function bucketLabel(key: string, useWeeks: boolean): string {
  const d = new Date(`${key}T00:00:00`);
  const formatted = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return useWeeks ? `Week of ${formatted}` : formatted;
}

/** Day-by-day (or week-by-week, once the range is wide) views/earnings/posts for one campaign. */
export async function getCampaignTimeSeries(
  campaignId: string,
  start: Date,
  end: Date
): Promise<{
  views: { label: string; value: number }[];
  earningsCents: { label: string; value: number }[];
  posts: { label: string; value: number }[];
}> {
  const [earnings, submissions] = await Promise.all([
    prisma.earning.findMany({
      where: { campaignId, submittedAt: { gte: start, lte: end } },
      select: { submittedAt: true, viewsCounted: true, amountCents: true },
    }),
    prisma.submission.findMany({
      where: { campaignId, submittedAt: { gte: start, lte: end } },
      select: { submittedAt: true },
    }),
  ]);

  const daySpan = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  );
  const useWeeks = daySpan > 60;

  const bucketOf = (d: Date): string => {
    if (!useWeeks) return dayKey(d);
    const weekStart = new Date(d);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    return dayKey(weekStart);
  };

  const viewsByBucket = new Map<string, number>();
  const earningsByBucket = new Map<string, number>();
  const postsByBucket = new Map<string, number>();

  for (const e of earnings) {
    const b = bucketOf(e.submittedAt);
    viewsByBucket.set(b, (viewsByBucket.get(b) ?? 0) + e.viewsCounted);
    earningsByBucket.set(b, (earningsByBucket.get(b) ?? 0) + e.amountCents);
  }
  for (const s of submissions) {
    const b = bucketOf(s.submittedAt);
    postsByBucket.set(b, (postsByBucket.get(b) ?? 0) + 1);
  }

  const buckets: string[] = [];
  const cursor = new Date(start);
  if (useWeeks) cursor.setDate(cursor.getDate() - cursor.getDay());
  // Cap the walk so a bogus/huge range can't hang the request.
  for (let i = 0; i < 400 && cursor <= end; i++) {
    buckets.push(bucketOf(cursor));
    cursor.setDate(cursor.getDate() + (useWeeks ? 7 : 1));
  }
  const uniqueBuckets = [...new Set(buckets)];

  return {
    views: uniqueBuckets.map((b) => ({
      label: bucketLabel(b, useWeeks),
      value: viewsByBucket.get(b) ?? 0,
    })),
    earningsCents: uniqueBuckets.map((b) => ({
      label: bucketLabel(b, useWeeks),
      value: earningsByBucket.get(b) ?? 0,
    })),
    posts: uniqueBuckets.map((b) => ({
      label: bucketLabel(b, useWeeks),
      value: postsByBucket.get(b) ?? 0,
    })),
  };
}

/** Views and post counts per platform for one campaign -- which platform is pulling its weight. */
export async function getPlatformBreakdown(
  campaignId: string,
  start: Date,
  end: Date
): Promise<{ platform: Platform; views: number; posts: number }[]> {
  const submissions = await prisma.submission.findMany({
    where: { campaignId, submittedAt: { gte: start, lte: end } },
    select: { id: true, platform: true, status: true },
  });

  const approvedIds = submissions.filter((s) => s.status === "APPROVED").map((s) => s.id);
  const snapshots =
    approvedIds.length > 0
      ? await prisma.viewSnapshot.findMany({
          where: { submissionId: { in: approvedIds } },
          orderBy: { capturedAt: "desc" },
        })
      : [];
  const latestViewsBySubmission = new Map<string, number>();
  for (const snap of snapshots) {
    if (!latestViewsBySubmission.has(snap.submissionId)) {
      latestViewsBySubmission.set(snap.submissionId, snap.viewCount);
    }
  }

  const byPlatform = new Map<Platform, { views: number; posts: number }>();
  for (const s of submissions) {
    const entry = byPlatform.get(s.platform) ?? { views: 0, posts: 0 };
    entry.views += latestViewsBySubmission.get(s.id) ?? 0;
    entry.posts += 1;
    byPlatform.set(s.platform, entry);
  }

  return [...byPlatform.entries()]
    .map(([platform, v]) => ({ platform, ...v }))
    .sort((a, b) => b.views - a.views);
}

export type TopVideoRow = {
  submissionId: string;
  clipGroupId: string | null;
  platform: Platform;
  postUrl: string;
  caption: string;
  thumbnailUrl: string | null;
  views: number;
  viewsPolledAt: Date | null;
  likes: number | null;
  postedAt: Date;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl: string | null;
  campaignBrandName: string;
  campaignLogoUrl: string | null;
};

/**
 * Best-performing posts by view count. Reads the view snapshots recorded
 * when a submission is approved -- the same numbers earnings are
 * calculated from, so the leaderboard and the money can never disagree.
 */
export async function getTopPerformingVideos({
  campaignId,
  start,
  end,
  limit = 10,
}: {
  campaignId?: string;
  start: Date;
  end: Date;
  limit?: number;
}): Promise<TopVideoRow[]> {
  const submissions = await prisma.submission.findMany({
    where: {
      status: "APPROVED",
      submittedAt: { gte: start, lte: end },
      ...(campaignId ? { campaignId } : {}),
    },
    include: {
      user: { select: { id: true, displayName: true, avatarUrl: true } },
      campaign: { select: { brandName: true, logoUrl: true } },
    },
  });
  if (submissions.length === 0) return [];

  const snapshots = await prisma.viewSnapshot.findMany({
    where: { submissionId: { in: submissions.map((s) => s.id) } },
    orderBy: { capturedAt: "desc" },
    select: { submissionId: true, viewCount: true, capturedAt: true },
  });
  const latest = new Map<string, { views: number; at: Date }>();
  for (const snap of snapshots) {
    if (!latest.has(snap.submissionId)) {
      latest.set(snap.submissionId, { views: snap.viewCount, at: snap.capturedAt });
    }
  }

  return submissions
    .map((s) => ({
      submissionId: s.id,
      clipGroupId: s.clipGroupId,
      platform: s.platform,
      postUrl: s.postUrl,
      caption: s.captionUsed ?? "(untitled)",
      thumbnailUrl: s.thumbnailUrl,
      views: latest.get(s.id)?.views ?? 0,
      viewsPolledAt: latest.get(s.id)?.at ?? null,
      likes: s.likesCount,
      postedAt: s.submittedAt,
      creatorId: s.user.id,
      creatorName: s.user.displayName,
      creatorAvatarUrl: s.user.avatarUrl,
      campaignBrandName: s.campaign.brandName,
      campaignLogoUrl: s.campaign.logoUrl,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);
}

/** Most active creators on one campaign, by post count in the window. */
export async function getCreatorPostingFrequency(
  campaignId: string,
  start: Date,
  end: Date,
  limit = 10
): Promise<{ userId: string; displayName: string; posts: number }[]> {
  const submissions = await prisma.submission.findMany({
    where: { campaignId, submittedAt: { gte: start, lte: end } },
    select: { userId: true },
  });
  const counts = new Map<string, number>();
  for (const s of submissions) counts.set(s.userId, (counts.get(s.userId) ?? 0) + 1);

  const users = await prisma.user.findMany({
    where: { id: { in: [...counts.keys()] } },
    select: { id: true, displayName: true },
  });
  const nameById = new Map(users.map((u) => [u.id, u.displayName]));

  return [...counts.entries()]
    .map(([userId, posts]) => ({ userId, displayName: nameById.get(userId) ?? "Unknown", posts }))
    .sort((a, b) => b.posts - a.posts)
    .slice(0, limit);
}

/** Cross-campaign comparison for the given window -- which campaign needs attention. */
export async function getCampaignComparison(
  start: Date,
  end: Date
): Promise<
  {
    id: string;
    brandName: string;
    logoUrl: string | null;
    views: number;
    posts: number;
    uniqueClips: number;
    creators: number;
    amountCents: number;
    postsPerDay: number;
  }[]
> {
  const campaigns = await prisma.campaign.findMany({
    select: { id: true, brandName: true, logoUrl: true, createdAt: true },
  });

  const [submissions, earnings] = await Promise.all([
    prisma.submission.findMany({
      where: { submittedAt: { gte: start, lte: end } },
      select: { campaignId: true, userId: true, clipGroupId: true },
    }),
    prisma.earning.findMany({
      where: { submittedAt: { gte: start, lte: end } },
      select: { campaignId: true, viewsCounted: true, amountCents: true },
    }),
  ]);

  const statsByCampaign = new Map<
    string,
    { views: number; posts: number; clips: Set<string>; creators: Set<string>; amountCents: number }
  >();
  for (const c of campaigns) {
    statsByCampaign.set(c.id, { views: 0, posts: 0, clips: new Set(), creators: new Set(), amountCents: 0 });
  }
  for (const s of submissions) {
    const entry = statsByCampaign.get(s.campaignId);
    if (!entry) continue;
    entry.posts += 1;
    entry.creators.add(s.userId);
    if (s.clipGroupId) entry.clips.add(s.clipGroupId);
  }
  for (const e of earnings) {
    const entry = statsByCampaign.get(e.campaignId);
    if (!entry) continue;
    entry.views += e.viewsCounted;
    entry.amountCents += e.amountCents;
  }

  const rangeDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  );

  return campaigns
    .map((c) => {
      const stats = statsByCampaign.get(c.id)!;
      return {
        id: c.id,
        brandName: c.brandName,
        logoUrl: c.logoUrl,
        views: stats.views,
        posts: stats.posts,
        uniqueClips: stats.clips.size,
        creators: stats.creators.size,
        amountCents: stats.amountCents,
        postsPerDay: stats.posts / rangeDays,
      };
    })
    .filter((c) => c.posts > 0)
    .sort((a, b) => b.views - a.views);
}

/* ------------------------------------------------------------------------ */
/* Hour-by-weekday and day-of-year buckets                                   */
/* ------------------------------------------------------------------------ */

/**
 * Posts by hour and weekday in the app timezone. For a campaign it's when
 * creators post; for the whole platform it's when the review queue fills.
 */
export async function getSubmissionHeatmap({
  campaignId,
  since,
  band = [9, 17],
}: {
  campaignId?: string;
  since: Date;
  band?: [number, number];
}): Promise<HeatmapGrid> {
  const submissions = await prisma.submission.findMany({
    where: {
      submittedAt: { gte: since },
      linkedAccount: { removedAt: null },
      ...(campaignId ? { campaignId } : {}),
    },
    select: { submittedAt: true },
  });

  const cells: number[][] = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  let max = 0;
  for (const s of submissions) {
    const z = zonedParts(s.submittedAt);
    const value = ++cells[z.weekday][z.hour];
    if (value > max) max = value;
  }
  return { cells, max, total: submissions.length, zone: timezoneAbbreviation(), band };
}

/**
 * A year of a creator's posting, one cell per day, counted in unique
 * videos. The grid is built here rather than in the component so the
 * "today" line is drawn once, server-side, in the app timezone.
 */
export async function getPostingGrid(userId: string, now: Date = new Date()): Promise<PostingGridData> {
  const start = new Date(now.getTime() - 371 * 24 * 60 * 60 * 1000);
  const submissions = await prisma.submission.findMany({
    where: { userId, submittedAt: { gte: start }, linkedAccount: { removedAt: null } },
    select: { id: true, clipGroupId: true, submittedAt: true },
    orderBy: { submittedAt: "asc" },
  });

  // First post of each clip decides its day.
  const seen = new Set<string>();
  const countByDay = new Map<string, number>();
  for (const s of submissions) {
    const key = s.clipGroupId ?? s.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const day = zonedParts(s.submittedAt).dateKey;
    countByDay.set(day, (countByDay.get(day) ?? 0) + 1);
  }

  // Walk 53 columns of Monday-to-Sunday weeks ending in the current week.
  const today = toZonedLocal(now);
  today.setHours(0, 0, 0, 0);
  const thisMonday = new Date(today);
  thisMonday.setDate(thisMonday.getDate() - ((today.getDay() + 6) % 7));
  const firstMonday = new Date(thisMonday);
  firstMonday.setDate(firstMonday.getDate() - 52 * 7);

  const weeks: PostingGridData["weeks"] = [];
  const monthLabels: PostingGridData["monthLabels"] = [];
  let max = 0;
  let total = 0;
  let lastMonth = -1;
  const cursor = new Date(firstMonday);
  for (let w = 0; w < 53; w++) {
    const week: PostingGridData["weeks"][number] = [];
    for (let d = 0; d < 7; d++) {
      const dateKey = localDateKey(cursor);
      const count = countByDay.get(dateKey) ?? 0;
      const future = cursor > today;
      if (!future) {
        total += count;
        if (count > max) max = count;
      }
      week.push({ dateKey, count, future });
      if (d === 0 && cursor.getMonth() !== lastMonth) {
        // Label a month at the first week that starts inside it, skipping
        // the very first column so the label never hangs off the left edge.
        if (w > 0 || lastMonth === -1) {
          monthLabels.push({
            week: w,
            label: cursor.toLocaleDateString("en-US", { month: "short" }),
          });
        }
        lastMonth = cursor.getMonth();
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  // Two labels in the first few columns collide; keep the later one.
  if (monthLabels.length > 1 && monthLabels[1].week - monthLabels[0].week < 3) {
    monthLabels.shift();
  }

  return { weeks, monthLabels, max, total };
}

/** Views (viewsCounted) by the weekday the video was posted, Monday first, in the app timezone. */
export async function getViewsByWeekday(
  campaignId: string,
  start: Date,
  end: Date
): Promise<number[]> {
  const earnings = await prisma.earning.findMany({
    where: { campaignId, submittedAt: { gte: start, lte: end } },
    select: { submittedAt: true, viewsCounted: true },
  });
  const byWeekday = Array<number>(7).fill(0);
  for (const e of earnings) {
    byWeekday[zonedParts(e.submittedAt).weekday] += e.viewsCounted;
  }
  return byWeekday;
}

/* ------------------------------------------------------------------------ */
/* Where the views come from, by creator country                             */
/* ------------------------------------------------------------------------ */

export type CountryViews = {
  code: string;
  name: string;
  views: number;
  creators: number;
};

/**
 * Views in the window attributed to the country each creator listed at
 * intake. There is no audience geography, so this is where the *creators*
 * are -- the honest version of a "reach by location" map.
 * Creators with no resolvable location are counted under `unknown`.
 */
export async function getViewsByCreatorCountry(
  campaignId: string,
  start: Date,
  end: Date
): Promise<{ countries: CountryViews[]; unknownViews: number; unknownCreators: number }> {
  const earnings = await prisma.earning.groupBy({
    by: ["userId"],
    where: { campaignId, submittedAt: { gte: start, lte: end } },
    _sum: { viewsCounted: true },
  });
  if (earnings.length === 0) return { countries: [], unknownViews: 0, unknownCreators: 0 };

  const users = await prisma.user.findMany({
    where: { id: { in: earnings.map((e) => e.userId) } },
    select: { id: true, country: true },
  });
  const countryByUser = new Map(users.map((u) => [u.id, countryCodeFor(u.country)]));

  const byCode = new Map<string, CountryViews>();
  let unknownViews = 0;
  let unknownCreators = 0;
  for (const e of earnings) {
    const code = countryByUser.get(e.userId) ?? null;
    const views = e._sum.viewsCounted ?? 0;
    if (!code) {
      unknownViews += views;
      unknownCreators += 1;
      continue;
    }
    const entry = byCode.get(code) ?? { code, name: countryName(code), views: 0, creators: 0 };
    entry.views += views;
    entry.creators += 1;
    byCode.set(code, entry);
  }
  return {
    countries: [...byCode.values()].sort((a, b) => b.views - a.views),
    unknownViews,
    unknownCreators,
  };
}
