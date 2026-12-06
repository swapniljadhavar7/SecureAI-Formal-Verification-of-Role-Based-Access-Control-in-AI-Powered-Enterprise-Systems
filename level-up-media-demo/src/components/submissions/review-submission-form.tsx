"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";
import { approveSubmission, rejectSubmission } from "@/actions/submissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RejectReasonPopover } from "@/components/submissions/reject-reason-popover";

/**
 * Review for a manually submitted post: the view count has to be read off
 * the creator's screenshot and typed in, then Approve (Enter does it too).
 * Deny opens the reason picker -- two clicks from here to a rejection the
 * creator can learn from.
 */
export function ReviewSubmissionForm({ submissionId }: { submissionId: string }) {
  const [pending, startTransition] = useTransition();
  const [acting, setActing] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decided, setDecided] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [viewCount, setViewCount] = useState("");

  const parsedViews = Number(viewCount);
  const viewsValid = viewCount !== "" && Number.isInteger(parsedViews) && parsedViews >= 0;

  function approve() {
    if (!viewsValid) {
      setError("Type the view count shown in the screenshot");
      return;
    }
    setError(null);
    setActing("approve");
    startTransition(async () => {
      const result = await approveSubmission(submissionId, parsedViews);
      setActing(null);
      if (result.error) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setDecided("APPROVED");
      toast.success(`Approved at ${parsedViews.toLocaleString("en-US")} views`);
    });
  }

  function deny(reason: string) {
    setError(null);
    setActing("reject");
    startTransition(async () => {
      const result = await rejectSubmission(submissionId, reason);
      setActing(null);
      if (result.error) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      setDecided("REJECTED");
      toast.success("Sent back with your reason");
    });
  }

  if (decided) {
    return (
      <span
        className={
          decided === "APPROVED"
            ? "flex items-center gap-1 text-sm font-medium text-success"
            : "flex items-center gap-1 text-sm text-muted-foreground"
        }
      >
        {decided === "APPROVED" ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
        {decided === "APPROVED" ? "Approved" : "Rejected"}
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:w-72">
      <Label htmlFor={`views-${submissionId}`} className="text-xs text-muted-foreground">
        Views in the screenshot
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={`views-${submissionId}`}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          placeholder="12400"
          value={viewCount}
          onChange={(e) => {
            setViewCount(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              approve();
            }
          }}
          aria-invalid={error ? true : undefined}
          className="w-28 tabular-nums"
        />
        <Button
          size="sm"
          disabled={pending || !viewsValid}
          onClick={approve}
          aria-busy={acting === "approve" || undefined}
        >
          {acting === "approve" ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          Approve
        </Button>
        <RejectReasonPopover onConfirm={deny} pending={pending && acting === "reject"} />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
