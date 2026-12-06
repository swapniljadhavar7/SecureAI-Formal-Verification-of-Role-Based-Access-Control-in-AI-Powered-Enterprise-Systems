"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteSubmission } from "@/actions/submissions";
import { Button } from "@/components/ui/button";

export function DeleteSubmissionButton({ submissionId }: { submissionId: string }) {
  const [pending, startTransition] = useTransition();
  const [deleted, setDeleted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteSubmission(submissionId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setDeleted(true);
    });
  }

  if (deleted) {
    return <span className="text-sm text-muted-foreground">Deleted</span>;
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Delete permanently?</span>
        <Button size="sm" variant="destructive" disabled={pending} onClick={handleDelete}>
          {pending ? "Deleting..." : "Confirm"}
        </Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
      Delete
    </Button>
  );
}
