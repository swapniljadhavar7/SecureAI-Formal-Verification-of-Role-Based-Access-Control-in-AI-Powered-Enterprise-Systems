import { Badge } from "@/components/ui/badge";
import { TRIAL_STATE_LABELS } from "@/lib/trial";
import type { TrialState } from "@/generated/prisma/client";

/**
 * Where a creator stands in a campaign's trial, on their own campaign page.
 *
 * They are being paid trial rates, which are usually lower than the real
 * deal, so leaving them to work it out from a number in their balance is
 * not acceptable. This says it plainly: that they are on a trial, what
 * passing asks for, how much room is left, and -- the part people assume
 * away -- that hitting the numbers does not promote them by itself.
 *
 * Presentational and server-rendered: the dates and the criteria arrive as
 * finished strings so nothing is formatted twice, once on each side of the
 * wire, which is how a date shifts between server and browser.
 */

const BADGE: Record<TrialState, "default" | "secondary" | "success" | "destructive"> = {
  NONE: "secondary",
  IN_TRIAL: "secondary",
  PENDING_REVIEW: "default",
  PASSED: "success",
  FAILED: "destructive",
};

export function TrialStatusCard({
  state,
  progress,
  deadlineLabel,
  videosRemaining,
  criteria,
  decisionNote,
}: {
  state: TrialState;
  /** "1 of 2 qualifying videos", from evaluateTrial. */
  progress: string;
  /** Already formatted for the viewer, or null when there is no deadline. */
  deadlineLabel: string | null;
  /** Null when the trial sets no video allowance. */
  videosRemaining: number | null;
  /** What passing asks for, from trialCriteriaLine. */
  criteria: string;
  decisionNote: string | null;
}) {
  if (state === "NONE") return null;

  return (
    <section className="flex flex-col gap-4 rounded-lg border bg-card p-4 shadow-card">
      <div className="flex items-center gap-4">
        <Badge variant={BADGE[state]}>{TRIAL_STATE_LABELS[state]}</Badge>
        <p className="text-sm font-medium">{progress}</p>
      </div>

      {state === "IN_TRIAL" && (
        <div className="flex flex-col gap-2">
          <Row label="To pass" value={criteria} />
          {deadlineLabel && <Row label="Deadline" value={deadlineLabel} />}
          {videosRemaining !== null && (
            <Row label="Videos left" value={`${videosRemaining} of your trial allowance`} />
          )}
          <p className="text-sm text-muted-foreground">
            Hitting the numbers doesn&rsquo;t promote you by itself: an admin reviews the trial and
            decides.
          </p>
        </div>
      )}

      {state === "PENDING_REVIEW" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            You&rsquo;ve done what the trial asked for. We&rsquo;re reviewing your work and will
            come back to you — this is a decision we make by hand, so it isn&rsquo;t instant.
          </p>
        </div>
      )}

      {state === "PASSED" && (
        <p className="text-sm">You passed. You&rsquo;re on the full rate now.</p>
      )}

      {state === "FAILED" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            This trial has ended and we&rsquo;re not commissioning more work on it. Everything you
            posted that was approved is still paid at the trial rate.
          </p>
          {decisionNote && <p className="text-sm text-muted-foreground">{decisionNote}</p>}
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
      <span className="text-overline text-muted-foreground sm:w-28 sm:shrink-0">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  );
}
