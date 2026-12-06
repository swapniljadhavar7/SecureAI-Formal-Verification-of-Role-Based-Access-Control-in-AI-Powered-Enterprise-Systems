"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LogOut } from "lucide-react";
import { leaveCampaign } from "@/actions/enrollments";
import { Button } from "@/components/ui/button";

export function LeaveCampaignButton({ campaignId }: { campaignId: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [left, setLeft] = useState(false);

  function handleLeave() {
    startTransition(async () => {
      const result = await leaveCampaign(campaignId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setLeft(true);
      toast.success("You've left this campaign");
    });
  }

  if (left) {
    return <span className="text-sm text-muted-foreground">You left this campaign</span>;
  }

  if (confirming) {
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex gap-2">
          <Button size="sm" variant="destructive" disabled={pending} onClick={handleLeave}>
            {pending ? "Leaving..." : "Yes, leave"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirming(false)}
          >
            Stay
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button
      size="sm"
      variant="destructive"
      className="self-start"
      onClick={() => setConfirming(true)}
    >
      <LogOut className="size-3.5" />
      Leave campaign
    </Button>
  );
}
