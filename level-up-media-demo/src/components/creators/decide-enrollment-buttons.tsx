"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2, X, Zap } from "lucide-react";
import { decideEnrollment } from "@/actions/enrollments";
import { Button } from "@/components/ui/button";

type Decision = "APPROVED" | "REJECTED";
type Acting = "APPROVED" | "SKIPPED" | "REJECTED";

/**
 * Approve or deny an application in one click each; the button that's
 * working shows it.
 *
 * On a campaign that runs a trial there are two ways to approve, because
 * they are different promises: into the trial (the default, and what the
 * campaign says it does) or straight onto full terms. Skipping is a
 * separate button rather than a checkbox so nobody does it by leaving a box
 * ticked from the last applicant.
 */
export function DecideEnrollmentButtons({
  enrollmentId,
  hasTrial = false,
  allowSkipTrial = true,
}: {
  enrollmentId: string;
  /** Whether this campaign runs a trial, which is what offers the skip. */
  hasTrial?: boolean;
  /** Whether the "skip trial" choice is offered. */
  allowSkipTrial?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [acting, setActing] = useState<Acting | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<Acting | null>(null);

  function decide(decision: Decision, skipTrial = false) {
    setError(null);
    const label: Acting = decision === "REJECTED" ? "REJECTED" : skipTrial ? "SKIPPED" : "APPROVED";
    setActing(label);
    startTransition(async () => {
      const result = await decideEnrollment(enrollmentId, decision, skipTrial);
      setActing(null);
      if (result.error) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setDecided(label);
      toast.success(
        decision === "REJECTED"
          ? "Application denied"
          : skipTrial
            ? "Approved on full terms -- no trial"
            : hasTrial
              ? "Approved into the trial"
              : "Approved -- they can start posting",
      );
    });
  }

  if (decided) {
    const approved = decided !== "REJECTED";
    return (
      <span
        className={
          approved
            ? "flex items-center gap-1 text-sm font-medium text-success"
            : "flex items-center gap-1 text-sm text-muted-foreground"
        }
      >
        {approved ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
        {decided === "SKIPPED" ? "Approved, no trial" : approved ? "Approved" : "Denied"}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          size="sm"
          disabled={pending}
          onClick={() => decide("APPROVED")}
          aria-busy={acting === "APPROVED" || undefined}
        >
          {acting === "APPROVED" ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Check aria-hidden />
          )}
          {hasTrial ? "Approve into trial" : "Approve"}
        </Button>

        {hasTrial && allowSkipTrial && (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => decide("APPROVED", true)}
            aria-busy={acting === "SKIPPED" || undefined}
            title="Approve straight onto full terms, skipping the trial"
          >
            {acting === "SKIPPED" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Zap aria-hidden />
            )}
            Skip trial
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => decide("REJECTED")}
          aria-busy={acting === "REJECTED" || undefined}
        >
          {acting === "REJECTED" ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <X aria-hidden />
          )}
          Deny
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
