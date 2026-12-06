"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { assignOffer } from "@/actions/offers";
import { decideCreatorTrial } from "@/actions/trials";
import { TRIAL_STATE_LABELS } from "@/lib/trial";
import type { TrialState } from "@/generated/prisma/client";

/**
 * Who is on this campaign, what they are paid, and who is waiting on a
 * decision.
 *
 * The pass/fail control lives here rather than on a separate queue page
 * because the decision is made while looking at the creator's work and
 * their offer, and splitting those across two screens is how someone ends
 * up passing the wrong person.
 */

export type CreatorPayRow = {
  userId: string;
  displayName: string;
  email: string;
  offerId: string | null;
  trialState: TrialState;
  trialProgress: string | null;
  trialEndsAt: string | null;
};

const TRIAL_BADGE: Partial<Record<TrialState, "default" | "secondary" | "destructive">> = {
  IN_TRIAL: "secondary",
  PENDING_REVIEW: "default",
  FAILED: "destructive",
};

export function CampaignCreatorsPay({
  campaignId,
  creators,
  offers,
  defaultPassOfferId,
}: {
  campaignId: string;
  creators: CreatorPayRow[];
  offers: { id: string; label: string; rank: number }[];
  defaultPassOfferId: string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [passOffer, setPassOffer] = useState<string>(defaultPassOfferId ?? "");
  const [pending, start] = useTransition();

  function changeOffer(userId: string, offerId: string) {
    setError(null);
    start(async () => {
      const result = await assignOffer({ campaignId, userId, offerId: offerId || null });
      if (result.error) setError(result.error);
    });
  }

  function decide(userId: string, pass: boolean) {
    setError(null);
    start(async () => {
      const result = await decideCreatorTrial({
        campaignId,
        userId,
        pass,
        note: pass ? null : note,
        offerId: pass ? passOffer || null : null,
      });
      if (result.error) setError(result.error);
      else {
        setDeciding(null);
        setNote("");
      }
    });
  }

  if (creators.length === 0) {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="text-h5">Creators</h2>
        <p className="rounded-lg border p-4 text-sm text-muted-foreground">
          Nobody is approved on this campaign yet.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-h5">Creators</h2>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {creators.map((creator) => (
          <li key={creator.userId} className="flex flex-col gap-4 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="font-medium">{creator.displayName}</span>
                <span className="text-sm text-muted-foreground">{creator.email}</span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {creator.trialState !== "NONE" && (
                  <div className="flex flex-col items-start gap-1">
                    <Badge variant={TRIAL_BADGE[creator.trialState] ?? "secondary"}>
                      {TRIAL_STATE_LABELS[creator.trialState]}
                    </Badge>
                    {creator.trialProgress && (
                      <span className="text-xs text-muted-foreground">{creator.trialProgress}</span>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Label htmlFor={`offer-${creator.userId}`} className="text-xs">
                    Offer
                  </Label>
                  <select
                    id={`offer-${creator.userId}`}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                    value={creator.offerId ?? ""}
                    disabled={pending}
                    onChange={(e) => changeOffer(creator.userId, e.target.value)}
                  >
                    <option value="">Campaign default</option>
                    {offers.map((offer) => (
                      <option key={offer.id} value={offer.id}>
                        {offer.label} (rank {offer.rank})
                      </option>
                    ))}
                  </select>
                </div>

                {creator.trialState === "PENDING_REVIEW" && deciding !== creator.userId && (
                  <Button type="button" onClick={() => setDeciding(creator.userId)}>
                    Decide
                  </Button>
                )}
              </div>
            </div>

            {deciding === creator.userId && (
              <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 shadow-card">
                <p className="text-sm">
                  Passing puts them on the offer below and asks them to sign the full agreement
                  before it applies. Not continuing is final and they are told the reason.
                </p>

                <div className="flex flex-col gap-1">
                  <Label htmlFor={`pass-${creator.userId}`}>Pass onto</Label>
                  <select
                    id={`pass-${creator.userId}`}
                    className="h-9 w-full rounded-md border bg-background px-3 text-sm sm:w-64"
                    value={passOffer}
                    onChange={(e) => setPassOffer(e.target.value)}
                  >
                    <option value="">The campaign default</option>
                    {offers.map((offer) => (
                      <option key={offer.id} value={offer.id}>
                        Rank {offer.rank} — {offer.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <Label htmlFor={`note-${creator.userId}`}>
                    Reason, if you&rsquo;re not continuing
                  </Label>
                  <Input
                    id={`note-${creator.userId}`}
                    value={note}
                    placeholder="The creator is shown this"
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => decide(creator.userId, true)}
                    disabled={pending}
                  >
                    {pending ? "Saving…" : "Pass the trial"}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => decide(creator.userId, false)}
                    disabled={pending || note.trim().length === 0}
                    title={note.trim().length === 0 ? "Give a reason first" : undefined}
                  >
                    Don&rsquo;t continue
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setDeciding(null);
                      setNote("");
                    }}
                    disabled={pending}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
