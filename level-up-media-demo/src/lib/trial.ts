import type { Platform, TrialState } from "@/generated/prisma/client";

/**
 * A campaign's trial terms, and whether a creator has met them.
 *
 * Pure: the rule about who may pass is the part worth testing, and it is
 * easier to be exhaustive about it without a database. The reads and the
 * state changes are in `trial-server.ts`.
 *
 * The one rule that is not negotiable here: **meeting the criteria does not
 * pass the trial.** It moves the creator to PENDING_REVIEW and stops. An
 * admin passes them, or fails them, by hand. A creator can hit every number
 * and still be wrong for the brand -- the wrong tone, a caption that broke
 * the brief, an audience that doesn't convert -- and none of that is in a
 * view count. So this module reports readiness; it never promotes.
 */
export type TrialConfig = {
  /** Days from the creator starting. Null means no deadline. */
  maxDays: number | null;
  /** Videos they may post under trial terms. Null means no limit. */
  maxVideos: number | null;
  /** Videos that must qualify. "One video on any platform" is 1. */
  requiredVideos: number;
  /** Views a video must reach to qualify. 0 means posting it is enough. */
  requiredViews: number;
  /** Platforms a trial video must be on. Empty means any one counts. */
  requiredPlatforms: Platform[];
};

/** One video the creator posted during the trial, as the trial judges it. */
export type TrialVideo = {
  /** Clip group id -- one video, however many platforms it went to. */
  clipGroupId: string;
  /** Platforms it is live and approved on. */
  platforms: Platform[];
  /**
   * Views deciding whether it qualifies: the best single platform, not the
   * sum. A trial asks "can you make a video that lands", and one video that
   * reached 10k on TikTok has done that; 4k scattered across three
   * platforms has not.
   */
  bestPlatformViews: number;
};

export type TrialProgress = {
  startedAt: Date;
  videos: TrialVideo[];
};

export type TrialEvaluation = {
  /** Videos that count toward passing. */
  qualifyingVideos: number;
  /** Still short by this many. 0 once the criteria are met. */
  videosShort: number;
  /** The criteria are met and an admin should look. Never a pass by itself. */
  readyForReview: boolean;
  /** The deadline or the video allowance ran out. */
  expired: boolean;
  /** Null when there is no deadline. */
  deadline: Date | null;
  /** Videos left inside the allowance. Null when there is no allowance. */
  videosRemaining: number | null;
  /** One line for the creator and the admin queue. */
  summary: string;
};

/** A video qualifies on platform coverage and on its own best view count. */
export function videoQualifies(config: TrialConfig, video: TrialVideo): boolean {
  const live = new Set(video.platforms);
  const platformsOk =
    config.requiredPlatforms.length > 0
      ? config.requiredPlatforms.every((platform) => live.has(platform))
      : live.size > 0;
  return platformsOk && video.bestPlatformViews >= config.requiredViews;
}

export function trialDeadline(config: TrialConfig, startedAt: Date): Date | null {
  if (config.maxDays === null) return null;
  return new Date(startedAt.getTime() + config.maxDays * 86_400_000);
}

export function evaluateTrial(
  config: TrialConfig,
  progress: TrialProgress,
  now: Date,
): TrialEvaluation {
  const qualifyingVideos = progress.videos.filter((video) => videoQualifies(config, video)).length;
  const videosShort = Math.max(0, config.requiredVideos - qualifyingVideos);
  const readyForReview = videosShort === 0;

  const deadline = trialDeadline(config, progress.startedAt);
  const pastDeadline = deadline !== null && now.getTime() >= deadline.getTime();

  const videosRemaining =
    config.maxVideos === null ? null : Math.max(0, config.maxVideos - progress.videos.length);
  // The allowance only runs out once it is spent AND the criteria are still
  // unmet. A creator who met them on their last allowed video is ready for
  // review, not expired -- the allowance caps trial-rate work, it is not a
  // second deadline to fall foul of.
  const outOfVideos = videosRemaining === 0 && !readyForReview;

  const expired = pastDeadline || outOfVideos;

  return {
    qualifyingVideos,
    videosShort,
    readyForReview,
    expired,
    deadline,
    videosRemaining,
    summary: summarize(config, qualifyingVideos, readyForReview, expired, pastDeadline),
  };
}

function summarize(
  config: TrialConfig,
  qualifyingVideos: number,
  readyForReview: boolean,
  expired: boolean,
  pastDeadline: boolean,
): string {
  const progress = `${qualifyingVideos} of ${config.requiredVideos}`;
  if (readyForReview) return `Criteria met (${progress}) — waiting on an admin`;
  if (expired) {
    return pastDeadline ? `Deadline passed at ${progress}` : `Trial videos used up at ${progress}`;
  }
  return `${progress} qualifying videos`;
}

/**
 * The state a creator's trial should move to on its own.
 *
 * Deliberately narrow: it may move IN_TRIAL to PENDING_REVIEW, and nothing
 * else. It never returns PASSED -- that is an admin's decision and comes
 * from `decideTrial` in trial-server.ts -- and it never returns FAILED,
 * because a creator who ran out of time is still owed a look rather than an
 * automatic rejection. Returning null means "leave it alone".
 */
export function nextAutomaticTrialState(
  current: TrialState,
  evaluation: TrialEvaluation,
): TrialState | null {
  if (current !== "IN_TRIAL") return null;
  if (evaluation.readyForReview || evaluation.expired) return "PENDING_REVIEW";
  return null;
}

/**
 * What passing asks for, in one short line: "1 video, 10,000 views".
 *
 * Deliberately short enough to sit on a campaign card. The card is where
 * somebody decides whether to apply, and "this is a trial" is the single
 * most consequential thing about the deal -- a creator who only reads the
 * rate will otherwise find out they are on a lower one after they have
 * already done the work.
 */
export function trialCriteriaLine(config: {
  requiredVideos: number;
  requiredViews: number;
  maxDays: number | null;
  maxVideos: number | null;
}): string {
  const many = config.requiredVideos !== 1;
  const videos = `${config.requiredVideos} video${many ? "s" : ""}`;
  const views =
    config.requiredViews > 0
      ? ` ${many ? "each reaching" : "reaching"} ${config.requiredViews.toLocaleString()} views`
      : "";
  // The allowance and the deadline are both ceilings on the attempt, not
  // part of what passing asks for, so they are said as what they are.
  const limits: string[] = [];
  if (config.maxVideos !== null) limits.push(`${config.maxVideos} tries`);
  if (config.maxDays !== null) limits.push(`${config.maxDays} days`);
  const allowance = limits.length > 0 ? `. You get ${limits.join(", ")}` : "";
  return `${videos}${views}${allowance}`;
}

/**
 * Whether a campaign's card should lead with its trial for this viewer.
 *
 * `trialState` alone cannot answer it, and reading it alone was a bug:
 * NONE means two different things. It is every applicant waiting on
 * review, for whom the trial is still entirely ahead, and it is also
 * somebody an admin waved past one with the skip button. Keying off the
 * state made the trial notice vanish the moment a creator applied --
 * precisely when they are deciding whether the deal is worth it, and
 * precisely when "this starts as a trial at a lower rate" is the most
 * consequential fact on the screen.
 *
 * So the enrolment status disambiguates: until somebody is approved the
 * trial is ahead of them whatever the state says, and once they are, the
 * state is the truth.
 */
export function shouldLeadWithTrial(
  hasTrial: boolean,
  enrollmentStatus: string | null,
  trialState: TrialState | null,
): boolean {
  if (!hasTrial) return false;
  if (enrollmentStatus === "APPROVED") return isPaidAsTrial(trialState ?? "NONE");
  // Not approved: applied, rejected, removed, or just browsing. A creator
  // who passed a trial here before and came back is the one exception.
  return trialState !== "PASSED";
}

export const TRIAL_STATE_LABELS: Record<TrialState, string> = {
  NONE: "No trial",
  IN_TRIAL: "In trial",
  PENDING_REVIEW: "Awaiting decision",
  PASSED: "Passed",
  FAILED: "Not continued",
};

/**
 * Whether trial pay applies. PENDING_REVIEW still pays trial rates: the
 * creator has not been taken on yet, and backdating the better rate to work
 * done under trial terms would make the admin's decision cost money
 * retroactively.
 */
export function isPaidAsTrial(state: TrialState): boolean {
  return state === "IN_TRIAL" || state === "PENDING_REVIEW";
}

/** Whether the creator may still post under this campaign at all. */
export function trialBlocksPosting(state: TrialState, evaluation: TrialEvaluation | null): boolean {
  if (state === "FAILED") return true;
  // Out of trial videos and waiting on a decision: posting more would be
  // unpaid work under terms nobody has agreed to extend.
  if (state === "PENDING_REVIEW" && evaluation?.videosRemaining === 0) return true;
  return false;
}
