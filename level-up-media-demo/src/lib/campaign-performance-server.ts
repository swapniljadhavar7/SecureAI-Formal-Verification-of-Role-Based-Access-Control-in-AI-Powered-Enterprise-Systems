import { prisma } from "@/lib/prisma";
import {
  campaignPerformance,
  groupVideos,
  type CampaignPerformance,
  type CreatorRef,
  type PostRow,
  type Video,
} from "@/lib/campaign-performance";

/**
 * The reads behind a campaign's Creators tab; the arithmetic is in
 * `campaign-performance.ts`.
 *
 * Every post on the campaign counts, including ones from an account since
 * removed: those videos may have earned, and what they cost is the point.
 * Views are each post's latest polled count.
 */

const CREATOR_SELECT = { id: true, displayName: true, email: true, avatarUrl: true } as const;

async function postsFor(where: { campaignId: string; userId?: string }): Promise<{
  posts: PostRow[];
  creators: CreatorRef[];
}> {
  const submissions = await prisma.submission.findMany({
    where,
    select: {
      id: true,
      userId: true,
      clipGroupId: true,
      platform: true,
      status: true,
      submittedAt: true,
      postUrl: true,
      captionUsed: true,
      thumbnailUrl: true,
      user: { select: CREATOR_SELECT },
    },
  });
  if (submissions.length === 0) return { posts: [], creators: [] };

  // The newest reading per post: one row each.
  const latest = await prisma.viewSnapshot.findMany({
    where: { submissionId: { in: submissions.map((s) => s.id) } },
    distinct: ["submissionId"],
    orderBy: [{ submissionId: "asc" }, { capturedAt: "desc" }],
    select: { submissionId: true, viewCount: true },
  });
  const viewsBySubmission = new Map(latest.map((s) => [s.submissionId, s.viewCount]));

  const creators = new Map<string, CreatorRef>();
  const posts = submissions.map((s) => {
    creators.set(s.user.id, s.user);
    return {
      id: s.id,
      userId: s.userId,
      clipGroupId: s.clipGroupId,
      platform: s.platform,
      status: s.status,
      postedAt: s.submittedAt,
      postUrl: s.postUrl,
      caption: s.captionUsed,
      thumbnailUrl: s.thumbnailUrl,
      views: viewsBySubmission.get(s.id) ?? 0,
    };
  });
  return { posts, creators: [...creators.values()] };
}

/** The whole campaign's Creators tab. */
export async function getCampaignPerformance(campaignId: string): Promise<CampaignPerformance> {
  const [{ posts, creators }, earnings, enrollments] = await Promise.all([
    postsFor({ campaignId }),
    prisma.earning.findMany({
      where: { campaignId },
      select: { userId: true, clipGroupId: true, amountCents: true },
    }),
    prisma.campaignEnrollment.findMany({
      where: { campaignId, status: "APPROVED" },
      select: { userId: true, decidedAt: true, user: { select: CREATOR_SELECT } },
    }),
  ]);

  const everyone = new Map(creators.map((c) => [c.id, c]));
  for (const e of enrollments) everyone.set(e.user.id, e.user);

  return campaignPerformance({
    posts,
    earnings,
    creators: [...everyone.values()],
    approved: enrollments.map((e) => ({ userId: e.userId, approvedAt: e.decidedAt })),
  });
}

/** One creator's videos on one campaign, newest first, and who they are. */
export async function getCreatorCampaignVideos(
  campaignId: string,
  userId: string,
): Promise<{ creator: CreatorRef | null; videos: Video[] }> {
  const [{ posts }, earnings, creator] = await Promise.all([
    postsFor({ campaignId, userId }),
    prisma.earning.findMany({
      where: { campaignId, userId },
      select: { userId: true, clipGroupId: true, amountCents: true },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: CREATOR_SELECT }),
  ]);
  return { creator, videos: groupVideos(posts, earnings) };
}
