"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { suspendCreator, reactivateCreator } from "@/actions/users";
import { Button } from "@/components/ui/button";

export function SuspendCreatorButton({
  userId,
  suspended,
}: {
  userId: string;
  suspended: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function handleReactivate() {
    startTransition(async () => {
      const result = await reactivateCreator(userId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Account reactivated");
    });
  }

  function handleSuspend() {
    startTransition(async () => {
      const result = await suspendCreator(userId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Account suspended");
      setConfirming(false);
    });
  }

  if (suspended) {
    return (
      <Button variant="outline" size="sm" disabled={pending} onClick={handleReactivate}>
        {pending ? "Reactivating..." : "Reactivate account"}
      </Button>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Suspend this creator?</span>
        <Button size="sm" variant="destructive" disabled={pending} onClick={handleSuspend}>
          {pending ? "Suspending..." : "Confirm"}
        </Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button variant="destructive" size="sm" onClick={() => setConfirming(true)}>
      Suspend account
    </Button>
  );
}
