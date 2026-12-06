"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { leaveCampaign } from "@/actions/enrollments";

/**
 * Leaving, from the card itself rather than only the full page. Compact by
 * default so it doesn't compete with the campaign artwork, expanding into its
 * own confirm rather than opening a dialog -- the card already opens one on
 * click, and nesting a second would fight it.
 *
 * Every handler stops propagation: this sits on top of a card whose whole
 * surface opens the detail modal.
 */
export function LeaveCampaignCornerButton({
  campaignId,
  onLeft,
}: {
  campaignId: string;
  onLeft?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function handleLeave(event: React.MouseEvent) {
    event.stopPropagation();
    startTransition(async () => {
      const result = await leaveCampaign(campaignId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setConfirming(false);
      onLeft?.();
      toast.success("You've left this campaign");
    });
  }

  if (confirming) {
    return (
      <div
        className="flex items-center gap-1 rounded-full bg-card/95 p-1 shadow-dropdown ring-1 ring-foreground/10 backdrop-blur-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={pending}
          onClick={handleLeave}
          className="rounded-full bg-destructive px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Leaving..." : "Leave"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={(e) => {
            e.stopPropagation();
            setConfirming(false);
          }}
          className="rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      title="Leave campaign"
      aria-label="Leave campaign"
      onClick={(e) => {
        e.stopPropagation();
        setConfirming(true);
      }}
      className="flex size-8 items-center justify-center rounded-full bg-card/90 text-destructive shadow-card ring-1 ring-destructive/25 backdrop-blur-sm transition-colors hover:bg-destructive hover:text-white"
    >
      <LogOut className="size-4" />
    </button>
  );
}
