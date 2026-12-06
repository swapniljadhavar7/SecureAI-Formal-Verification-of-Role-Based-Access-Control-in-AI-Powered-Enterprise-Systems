"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { archiveOffer, saveOffer } from "@/actions/offers";
import { guaranteedPerVideoCents, PAY_MODEL_LABELS, PAY_MODEL_OPTIONS } from "@/lib/campaign";
import { centsToDollarsInput, dollarsToCents, formatCents } from "@/lib/money";
import { hasBasePay, hasCpm, paysViewBonuses } from "@/lib/pay-structure";
import type { PayModel } from "@/generated/prisma/client";

/**
 * The offer ladder: the pay range on one campaign.
 *
 * Rank 1 is the best offer. The usual difference between two rungs is a
 * single dollar amount -- $20 a video against $15 -- which is why each
 * offer carries a whole pay structure rather than a discount off the
 * campaign: an offer can also be a different shape entirely.
 *
 * An offer's tiers are left empty unless its model pays from them, in which
 * case an empty list means "inherit the campaign's bonuses" -- so changing
 * one rate never means copying a bonus table.
 */

export type OfferRow = {
  id: string;
  label: string;
  rank: number;
  payModel: PayModel;
  cpmCents: number | null;
  basePayCents: number | null;
  tiers: { minViews: number; payoutCents: number }[];
  creatorCount: number;
};

type Draft = {
  id: string | null;
  label: string;
  rank: string;
  payModel: PayModel;
  baseDollars: string;
  cpmDollars: string;
  tiers: { views: string; dollars: string }[];
};

function draftFrom(offer: OfferRow | null, nextRank: number): Draft {
  return {
    id: offer?.id ?? null,
    label: offer?.label ?? "",
    rank: String(offer?.rank ?? nextRank),
    payModel: offer?.payModel ?? "BASE_ONLY",
    baseDollars: centsToDollarsInput(offer?.basePayCents),
    cpmDollars: centsToDollarsInput(offer?.cpmCents),
    tiers: (offer?.tiers ?? []).map((tier) => ({
      views: String(tier.minViews),
      dollars: centsToDollarsInput(tier.payoutCents),
    })),
  };
}

function describe(offer: OfferRow): string {
  const cpm = offer.cpmCents ? formatCents(offer.cpmCents) : "$0";
  if (offer.payModel === "CPM_LINEAR") return `${cpm} CPM`;
  // The guarantee can still sit in the bonus table on an older campaign,
  // so it is read the same way the cards read it rather than straight off
  // the column.
  const base = formatCents(guaranteedPerVideoCents(offer));
  if (offer.payModel === "BASE_PLUS_CPM") return `${base}/video + ${cpm} CPM`;
  return offer.tiers.length > 0 ? `${base}/video + bonuses` : `${base}/video`;
}

export function OffersEditor({ campaignId, offers }: { campaignId: string; offers: OfferRow[] }) {
  const nextRank = offers.length > 0 ? Math.max(...offers.map((o) => o.rank)) + 1 : 1;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    if (!draft) return;
    setError(null);
    start(async () => {
      const result = await saveOffer({
        campaignId,
        offerId: draft.id,
        label: draft.label,
        rank: Number(draft.rank),
        payModel: draft.payModel,
        basePayCents: hasBasePay(draft.payModel) ? dollarsToCents(draft.baseDollars) : null,
        cpmCents: hasCpm(draft.payModel) ? dollarsToCents(draft.cpmDollars) : null,
        tiers: paysViewBonuses(draft.payModel)
          ? draft.tiers
              .map((tier) => ({
                minViews: Number(tier.views),
                payoutCents: dollarsToCents(tier.dollars) ?? 0,
              }))
              .filter((tier) => Number.isFinite(tier.minViews))
          : undefined,
      });
      if (result.error) setError(result.error);
      else setDraft(null);
    });
  }

  function remove(offer: OfferRow) {
    setError(null);
    start(async () => {
      const result = await archiveOffer(offer.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-h5">Offers</h2>
      </div>

      {offers.length === 0 && draft === null && (
        <p className="rounded-lg border p-4 text-sm text-muted-foreground">
          No offers yet, so every approved creator is paid the campaign default. Add one to start
          paying creators different rates for the same campaign.
        </p>
      )}

      {offers.length > 0 && (
        <ul className="flex flex-col gap-2">
          {offers.map((offer) => (
            <li
              key={offer.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4"
            >
              <div className="flex items-center gap-4">
                <Badge variant="secondary">Rank {offer.rank}</Badge>
                <div className="flex flex-col">
                  <span className="font-medium">{offer.label}</span>
                  <span className="text-sm text-muted-foreground">
                    {PAY_MODEL_LABELS[offer.payModel]} — {describe(offer)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {offer.creatorCount} creator{offer.creatorCount === 1 ? "" : "s"}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDraft(draftFrom(offer, nextRank))}
                  disabled={pending}
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => remove(offer)}
                  disabled={pending || offer.creatorCount > 0}
                  title={
                    offer.creatorCount > 0
                      ? "Move the creators on it to another offer first"
                      : "Archive this offer"
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {draft === null ? (
        <Button
          type="button"
          variant="secondary"
          onClick={() => setDraft(draftFrom(null, nextRank))}
          disabled={pending}
        >
          <Plus className="size-4" /> Add an offer
        </Button>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 shadow-card">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="offerLabel">Name</Label>
              <Input
                id="offerLabel"
                value={draft.label}
                placeholder="A"
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="offerRank">Rank</Label>
              <Input
                id="offerRank"
                type="number"
                min="1"
                value={draft.rank}
                onChange={(e) => setDraft({ ...draft, rank: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="offerPayModel">Pay model</Label>
              <select
                id="offerPayModel"
                className="h-9 rounded-md border bg-background px-3 text-sm"
                value={draft.payModel}
                onChange={(e) => setDraft({ ...draft, payModel: e.target.value as PayModel })}
              >
                {PAY_MODEL_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {hasBasePay(draft.payModel) && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="offerBase">Pay per video ($)</Label>
                <Input
                  id="offerBase"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="15.00"
                  value={draft.baseDollars}
                  onChange={(e) => setDraft({ ...draft, baseDollars: e.target.value })}
                />
              </div>
            )}
            {hasCpm(draft.payModel) && (
              <div className="flex flex-col gap-1">
                <Label htmlFor="offerCpm">CPM ($ per 1,000 views)</Label>
                <Input
                  id="offerCpm"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="2.50"
                  value={draft.cpmDollars}
                  onChange={(e) => setDraft({ ...draft, cpmDollars: e.target.value })}
                />
              </div>
            )}
          </div>

          {paysViewBonuses(draft.payModel) && (
            <div className="flex flex-col gap-2">
              <Label>View bonuses</Label>
              {draft.tiers.map((tier, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    type="number"
                    min="0"
                    placeholder="10000"
                    className="w-36"
                    value={tier.views}
                    onChange={(e) => {
                      const tiers = [...draft.tiers];
                      tiers[index] = { ...tier, views: e.target.value };
                      setDraft({ ...draft, tiers });
                    }}
                  />
                  <span className="text-sm text-muted-foreground">views pays $</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="50.00"
                    className="w-32"
                    value={tier.dollars}
                    onChange={(e) => {
                      const tiers = [...draft.tiers];
                      tiers[index] = { ...tier, dollars: e.target.value };
                      setDraft({ ...draft, tiers });
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setDraft({ ...draft, tiers: draft.tiers.filter((_, i) => i !== index) })
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setDraft({ ...draft, tiers: [...draft.tiers, { views: "", dollars: "" }] })
                }
              >
                <Plus className="size-4" /> Add a tier
              </Button>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="button" onClick={submit} disabled={pending}>
              {pending ? "Saving…" : draft.id ? "Save offer" : "Add offer"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft(null);
                setError(null);
              }}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
