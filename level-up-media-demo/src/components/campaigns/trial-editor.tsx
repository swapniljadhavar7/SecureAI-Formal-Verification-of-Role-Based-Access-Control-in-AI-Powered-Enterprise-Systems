"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { removeTrial, saveTrial } from "@/actions/trials";
import { PAY_MODEL_OPTIONS } from "@/lib/campaign";
import { centsToDollarsInput, dollarsToCents } from "@/lib/money";
import { hasBasePay, hasCpm } from "@/lib/pay-structure";
import { PLATFORM_LABELS, PLATFORM_OPTIONS } from "@/lib/platform";
import type { PayModel, Platform } from "@/generated/prisma/client";

/**
 * Whether this campaign runs a trial, and on what terms.
 *
 * A campaign has a trial when these terms exist and none when they don't --
 * there is no on/off switch to fall out of step with the terms themselves.
 * Removing it is refused while anyone is still mid-trial, because deleting
 * the rules under a creator would silently move them onto full pay.
 */

export type TrialValues = {
  maxDays: number | null;
  maxVideos: number | null;
  requiredVideos: number;
  requiredViews: number;
  requiredPlatforms: Platform[];
  payModel: PayModel;
  cpmCents: number | null;
  basePayCents: number | null;
  passToOfferId: string | null;
};

const NEW_TRIAL: TrialValues = {
  maxDays: 14,
  maxVideos: 3,
  requiredVideos: 1,
  requiredViews: 0,
  requiredPlatforms: [],
  payModel: "BASE_ONLY",
  cpmCents: null,
  basePayCents: null,
  passToOfferId: null,
};

export function TrialEditor({
  campaignId,
  trial,
  offers,
  liveTrialCount,
}: {
  campaignId: string;
  trial: TrialValues | null;
  offers: { id: string; label: string; rank: number }[];
  /** Creators currently in the trial or awaiting a decision. */
  liveTrialCount: number;
}) {
  const [draft, setDraft] = useState<TrialValues | null>(trial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    if (!draft) return;
    setError(null);
    start(async () => {
      const result = await saveTrial({
        campaignId,
        maxDays: draft.maxDays,
        maxVideos: draft.maxVideos,
        requiredVideos: draft.requiredVideos,
        requiredViews: draft.requiredViews,
        requiredPlatforms: draft.requiredPlatforms,
        payModel: draft.payModel,
        cpmCents: hasCpm(draft.payModel) ? draft.cpmCents : null,
        basePayCents: hasBasePay(draft.payModel) ? draft.basePayCents : null,
        passToOfferId: draft.passToOfferId,
      });
      if (result.error) setError(result.error);
    });
  }

  function drop() {
    setError(null);
    start(async () => {
      const result = await removeTrial(campaignId);
      if (result.error) setError(result.error);
      else setDraft(null);
    });
  }

  if (draft === null) {
    return (
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-h5">Trial</h2>
          <p className="text-sm text-muted-foreground">
            No trial. Approved creators start on full terms.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => setDraft(NEW_TRIAL)}>
          Add a trial
        </Button>
      </section>
    );
  }

  const togglePlatform = (platform: Platform) =>
    setDraft({
      ...draft,
      requiredPlatforms: draft.requiredPlatforms.includes(platform)
        ? draft.requiredPlatforms.filter((p) => p !== platform)
        : [...draft.requiredPlatforms, platform],
    });

  const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-h5">Trial</h2>
      </div>

      <div className="flex flex-col gap-6 rounded-lg border bg-card p-4 shadow-card">
        <div className="flex flex-col gap-2">
          <Label>How long it runs</Label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="1"
                className="w-24"
                value={draft.maxDays ?? ""}
                onChange={(e) => setDraft({ ...draft, maxDays: numberOrNull(e.target.value) })}
              />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="1"
                className="w-24"
                value={draft.maxVideos ?? ""}
                onChange={(e) => setDraft({ ...draft, maxVideos: numberOrNull(e.target.value) })}
              />
              <span className="text-sm text-muted-foreground">videos allowed</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>What passing asks for</Label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="1"
                className="w-24"
                value={draft.requiredVideos}
                onChange={(e) =>
                  setDraft({ ...draft, requiredVideos: Number(e.target.value) || 1 })
                }
              />
              <span className="text-sm text-muted-foreground">qualifying videos</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min="0"
                className="w-28"
                value={draft.requiredViews}
                onChange={(e) => setDraft({ ...draft, requiredViews: Number(e.target.value) || 0 })}
              />
              <span className="text-sm text-muted-foreground">views each (0 = any)</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Platforms a trial video must be on</Label>
          <div className="flex flex-wrap gap-4">
            {PLATFORM_OPTIONS.map(([platform]) => (
              <label key={platform} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={draft.requiredPlatforms.includes(platform)}
                  onCheckedChange={() => togglePlatform(platform)}
                />
                {PLATFORM_LABELS[platform]}
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="trialPayModel">Trial pay</Label>
          <select
            id="trialPayModel"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm sm:w-64"
            value={draft.payModel}
            onChange={(e) => setDraft({ ...draft, payModel: e.target.value as PayModel })}
          >
            {PAY_MODEL_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <div className="grid gap-4 sm:grid-cols-2">
            {hasBasePay(draft.payModel) && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="trialBase">Pay per video ($)</Label>
                <Input
                  id="trialBase"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={centsToDollarsInput(draft.basePayCents)}
                  onChange={(e) =>
                    setDraft({ ...draft, basePayCents: dollarsToCents(e.target.value) ?? null })
                  }
                />
              </div>
            )}
            {hasCpm(draft.payModel) && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="trialCpm">CPM ($ per 1,000 views)</Label>
                <Input
                  id="trialCpm"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={centsToDollarsInput(draft.cpmCents)}
                  onChange={(e) =>
                    setDraft({ ...draft, cpmCents: dollarsToCents(e.target.value) ?? null })
                  }
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="passTo">Where a passing creator lands</Label>
          <select
            id="passTo"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm sm:w-64"
            value={draft.passToOfferId ?? ""}
            onChange={(e) => setDraft({ ...draft, passToOfferId: e.target.value || null })}
          >
            <option value="">The campaign default</option>
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                Rank {offer.rank} — {offer.label}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={submit} disabled={pending}>
            {pending ? "Saving…" : "Save trial"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={drop}
            disabled={pending || liveTrialCount > 0}
            title={
              liveTrialCount > 0
                ? `${liveTrialCount} creator(s) are still on this trial — decide on them first`
                : "Remove the trial from this campaign"
            }
          >
            Remove trial
          </Button>
        </div>
      </div>
    </section>
  );
}
