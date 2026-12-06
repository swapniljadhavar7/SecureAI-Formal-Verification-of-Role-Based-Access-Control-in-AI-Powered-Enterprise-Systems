"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { adminRemoveLinkedAccount } from "@/actions/accounts";
import { Button } from "@/components/ui/button";

export function AdminRemoveAccountButton({ accountId }: { accountId: string }) {
  const [pending, startTransition] = useTransition();
  const [removed, setRemoved] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function handleRemove() {
    startTransition(async () => {
      const result = await adminRemoveLinkedAccount(accountId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setRemoved(true);
    });
  }

  if (removed) {
    return <span className="text-sm text-muted-foreground">Removed</span>;
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <Button size="sm" variant="destructive" disabled={pending} onClick={handleRemove}>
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
      Remove
    </Button>
  );
}
