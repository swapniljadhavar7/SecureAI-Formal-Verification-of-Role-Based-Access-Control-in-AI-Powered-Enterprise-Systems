"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Building2, X } from "lucide-react";
import { markEnrollmentCelebrated } from "@/actions/enrollments";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS } from "@/lib/platform";
import type { Platform } from "@/generated/prisma/client";

/**
 * The "you're in" moment, in the same shape as the rank-up: shown once per
 * approval, the first time the creator's pages render after an admin says
 * yes (the live refresh means that's usually within seconds, on whatever
 * page they're on), dismissed by them rather than a timer. The brand's
 * mark takes the emblem's place; the one next step is the button.
 */
export function CampaignAcceptedCelebration({
  enrollmentId,
  campaign,
  displayName,
}: {
  enrollmentId: string;
  campaign: {
    id: string;
    brandName: string;
    logoUrl: string | null;
    thumbnailUrl: string | null;
    requiredPlatforms: Platform[];
  };
  displayName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [pending, startTransition] = useTransition();

  function dismiss(then?: () => void) {
    setOpen(false);
    startTransition(async () => {
      await markEnrollmentCelebrated(enrollmentId);
      then?.();
    });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const firstName = displayName.split(" ")[0] || "You";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="accepted-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-6 backdrop-blur-sm"
    >
      <div className="celebrate-card relative flex w-full max-w-sm flex-col items-center gap-6 overflow-hidden rounded-2xl border bg-card p-8 text-center shadow-modal">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-56"
          style={{
            background:
              "radial-gradient(60% 70% at 50% 30%, color-mix(in oklab, var(--primary) 26%, transparent), transparent 70%)",
          }}
        />
        <button
          type="button"
          onClick={() => dismiss()}
          aria-label="Close"
          className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <X className="size-4" />
        </button>

        <span className="relative flex size-28 items-center justify-center">
          <span aria-hidden className="pulse-ring inset-0" />
          <span className="rank-land relative flex size-28 items-center justify-center overflow-hidden rounded-2xl bg-brand-100 text-3xl font-semibold text-brand-700 shadow-card ring-1 ring-foreground/10">
            {campaign.logoUrl ? (
              <Image
                src={campaign.logoUrl}
                alt=""
                fill
                unoptimized
                className="object-cover"
              />
            ) : campaign.brandName ? (
              campaign.brandName.charAt(0).toUpperCase()
            ) : (
              <Building2 className="size-8" />
            )}
          </span>
        </span>

        <div className="flex flex-col gap-1">
          <p className="text-overline text-muted-foreground">You&rsquo;re in</p>
          <h2 id="accepted-title" className="text-h3 text-balance">
            {campaign.brandName} picked you
          </h2>
          <p className="text-sm text-muted-foreground">
            {firstName}, you&rsquo;re on the campaign. Link the accounts
            you&rsquo;ll post from and every video from here counts.
          </p>
        </div>

        {campaign.requiredPlatforms.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>Posting on</span>
            {campaign.requiredPlatforms.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5"
              >
                <PlatformIcon platform={p} className="size-3" />
                {PLATFORM_LABELS[p]}
              </span>
            ))}
          </div>
        )}

        <div className="flex w-full flex-col gap-2">
          <Button
            size="lg"
            className="w-full"
            disabled={pending}
            onClick={() =>
              dismiss(() =>
                router.push(`/creator/campaigns/${campaign.id}/start`),
              )
            }
          >
            Set up my accounts
            <ArrowRight aria-hidden />
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            disabled={pending}
            onClick={() => dismiss()}
          >
            Later
          </Button>
        </div>
      </div>
    </div>
  );
}
