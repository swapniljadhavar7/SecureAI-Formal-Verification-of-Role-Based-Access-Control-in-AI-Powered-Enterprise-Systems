"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { removeLinkedAccount } from "@/actions/accounts";
import { Button } from "@/components/ui/button";

export function RemoveAccountButton({ accountId }: { accountId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    // One click used to remove it, and with it every post still waiting
    // for review on this account: those leave the review queue for good.
    if (
      !confirm(
        "Remove this account? Its posts stop being tracked, and any still waiting for review won't be reviewed. Approved posts and their earnings stay. You can link an account for this platform again afterwards.",
      )
    )
      return;
    startTransition(async () => {
      const result = await removeLinkedAccount(accountId);
      if (result.error) toast.error(result.error);
    });
  }

  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={handleClick}>
      {pending ? "Removing..." : "Remove"}
    </Button>
  );
}
