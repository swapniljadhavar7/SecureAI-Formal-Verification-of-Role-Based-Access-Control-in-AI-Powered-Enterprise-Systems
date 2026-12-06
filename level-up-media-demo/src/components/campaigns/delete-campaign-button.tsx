"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteCampaign } from "@/actions/campaigns";
import { Button } from "@/components/ui/button";

export function DeleteCampaignButton({ campaignId }: { campaignId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    if (
      !confirm(
        "Delete this campaign? This also permanently deletes every enrollment, submission, view snapshot, and earning tied to it. There's no undo."
      )
    )
      return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteCampaign(campaignId);
      } catch (err) {
        // A successful delete throws Next's internal redirect signal, not a
        // real error -- only surface actual failures.
        const digest = (err as { digest?: string })?.digest;
        if (digest?.startsWith("NEXT_REDIRECT")) return;
        if (err instanceof Error) {
          setError(err.message);
          toast.error(err.message);
        }
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={handleClick}
      >
        {pending ? "Deleting..." : "Delete campaign"}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
