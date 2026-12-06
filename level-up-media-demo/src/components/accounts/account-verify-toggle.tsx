"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { toggleAccountVerified } from "@/actions/accounts";
import { cn } from "@/lib/utils";

/**
 * Verify / reject as two explicit buttons rather than one switch, so the
 * current state is readable without interpreting a toggle -- and either side
 * can be pressed again to undo a misclick, since both directions are just a
 * write of the same flag.
 */
export function AccountVerifyToggle({
  accountId,
  verified,
}: {
  accountId: string;
  verified: boolean;
}) {
  const [current, setCurrent] = useState(verified);
  const [pending, startTransition] = useTransition();

  function set(next: boolean) {
    if (next === current || pending) return;
    const previous = current;
    setCurrent(next);
    startTransition(async () => {
      const result = await toggleAccountVerified(accountId, next);
      if (result.error) {
        setCurrent(previous);
        toast.error(result.error);
      }
    });
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border p-0.5"
      role="group"
      aria-label="Account verification"
    >
      <button
        type="button"
        onClick={() => set(true)}
        disabled={pending}
        aria-pressed={current}
        title="Verified"
        className={cn(
          "flex size-7 items-center justify-center rounded-full transition-colors disabled:opacity-60",
          current
            ? "bg-success text-success-foreground"
            : "text-muted-foreground hover:bg-muted"
        )}
      >
        <Check className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => set(false)}
        disabled={pending}
        aria-pressed={!current}
        title="Not verified"
        className={cn(
          "flex size-7 items-center justify-center rounded-full transition-colors disabled:opacity-60",
          !current
            ? "bg-destructive text-white"
            : "text-muted-foreground hover:bg-muted"
        )}
      >
        <X className="size-4" />
      </button>
    </span>
  );
}
