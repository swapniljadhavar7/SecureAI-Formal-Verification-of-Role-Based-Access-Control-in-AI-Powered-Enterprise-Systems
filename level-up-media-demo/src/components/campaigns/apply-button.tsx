"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { applyToCampaign } from "@/actions/enrollments";
import { Button } from "@/components/ui/button";

/**
 * One click, three states: ready, applying (spinner, can't double-apply),
 * applied (a check, then what happens next). The error, if any, sits
 * under the button as well as in a toast, so it's still there after the
 * toast is gone.
 */
export function ApplyButton({ campaignId }: { campaignId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await applyToCampaign(campaignId);
      if (result.error) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setApplied(true);
      toast.success("Application sent");
    });
  }

  if (applied) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-success">
          <Check className="size-4" aria-hidden /> Applied
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button disabled={pending} onClick={handleClick} aria-busy={pending || undefined}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> Applying...
          </>
        ) : (
          "Apply to join"
        )}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
