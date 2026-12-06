"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { removeFromCampaign, reinstateEnrollment } from "@/actions/enrollments";
import { Button } from "@/components/ui/button";

/**
 * Removal and reinstatement from one control, because removal gets used for
 * pauses and misclicks as often as for anything final -- if putting someone
 * back needed a different screen, the mistake would just stand.
 */
export function RemoveFromCampaignButton({
  enrollmentId,
  removed = false,
}: {
  enrollmentId: string;
  /** Renders the reinstate side of the toggle instead. */
  removed?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [isRemoved, setIsRemoved] = useState(removed);
  const [confirming, setConfirming] = useState(false);

  function run(action: () => Promise<{ error?: string }>, nextState: boolean) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setIsRemoved(nextState);
      setConfirming(false);
    });
  }

  if (isRemoved) {
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => reinstateEnrollment(enrollmentId), false)}
      >
        {pending ? "Adding back..." : "Allow back in"}
      </Button>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Remove from campaign?</span>
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() => run(() => removeFromCampaign(enrollmentId), true)}
        >
          {pending ? "Removing..." : "Confirm"}
        </Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
      Remove from campaign
    </Button>
  );
}
