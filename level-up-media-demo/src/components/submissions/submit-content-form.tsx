"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";
import { createSubmission, type SubmissionActionState } from "@/actions/submissions";
import { Form } from "@/components/ui/form";
import { Field, FieldError, FieldInput, FieldLabel } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS, withArticle } from "@/lib/platform";
import type { Platform } from "@/generated/prisma/client";

type CampaignOption = {
  id: string;
  brandName: string;
  requiredPlatforms: Platform[];
};

type AccountOption = {
  id: string;
  campaignId: string;
  platform: Platform;
  handle: string;
};

type RowState = { postUrl: string; captionUsed: string };
const EMPTY_ROW: RowState = { postUrl: "", captionUsed: "" };

/** Where each platform's posts live, so a TikTok link pasted under Instagram is caught before review. */
const PLATFORM_HOSTS: Record<Platform, string[]> = {
  INSTAGRAM: ["instagram.com"],
  TIKTOK: ["tiktok.com"],
  YOUTUBE: ["youtube.com", "youtu.be"],
  FACEBOOK: ["facebook.com", "fb.watch", "fb.com"],
  SNAPCHAT: ["snapchat.com"],
};

function validatePostUrl(platform: Platform) {
  return (value: unknown): string | null => {
    const raw = String(value ?? "").trim();
    if (!raw) return null;
    let host: string;
    try {
      host = new URL(raw).hostname.replace(/^www\./, "");
    } catch {
      return "Paste the full link to the post, starting with https://";
    }
    const ok = PLATFORM_HOSTS[platform].some((h) => host === h || host.endsWith(`.${h}`));
    return ok ? null : `That doesn't look like ${withArticle(platform)} link`;
  };
}

/**
 * Content is submitted as one "clip" -- a single piece of content posted to
 * every platform the campaign requires, all at once. It only earns once
 * every required platform's link is approved (see computeEarningAmountCents),
 * and each platform can only appear once per clip, so the fields are one
 * fixed row per required platform rather than a free-form picker. Campaigns
 * with no specific platform requirement fall back to a single free choice.
 * An admin enters each post's view count when approving it.
 */
export function SubmitContentForm({
  campaigns,
  accounts,
  defaultCampaignId,
}: {
  campaigns: CampaignOption[];
  accounts: AccountOption[];
  defaultCampaignId?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<SubmissionActionState>({});
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [campaignId, setCampaignId] = useState(defaultCampaignId ?? campaigns[0]?.id ?? "");
  const selectedCampaign = campaigns.find((c) => c.id === campaignId) ?? campaigns[0];
  const campaignAccounts = accounts.filter((a) => a.campaignId === campaignId);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createSubmission({}, formData);
      // The action redirects on success, which resolves with nothing here;
      // only a failure comes back as a value.
      if (result?.error) {
        setState(result);
        toast.error(result.error);
        return;
      }
      setDone(true);
      toast.success("Submitted for review");
      router.push("/creator/submissions");
    });
  }

  return (
    <Form onSubmit={submit} errors={state.fieldErrors} className="gap-6">
      <Field name="campaignId" className="max-w-md">
        <FieldLabel>Campaign</FieldLabel>
        <Select
          items={campaigns.map((c) => ({ value: c.id, label: c.brandName }))}
          value={campaignId}
          onValueChange={(value) => setCampaignId(value ?? "")}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {campaigns.map((campaign) => (
              <SelectItem key={campaign.id} value={campaign.id}>
                {campaign.brandName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {selectedCampaign && (
        <ClipFields
          key={campaignId}
          campaign={selectedCampaign}
          accounts={campaignAccounts}
          pending={pending}
          done={done}
          error={state.error}
        />
      )}
    </Form>
  );
}

function ClipFields({
  campaign,
  accounts,
  pending,
  done,
  error,
}: {
  campaign: CampaignOption;
  accounts: AccountOption[];
  pending: boolean;
  done: boolean;
  error?: string;
}) {
  const requiredPlatforms = campaign.requiredPlatforms;
  const isFixedMode = requiredPlatforms.length > 0;
  const accountByPlatform = new Map(accounts.map((a) => [a.platform, a]));
  const missingPlatforms = requiredPlatforms.filter((p) => !accountByPlatform.has(p));

  const [rows, setRows] = useState<Partial<Record<Platform, RowState>>>({});
  const [freeAccountId, setFreeAccountId] = useState(accounts[0]?.id ?? "");
  const [freeRow, setFreeRow] = useState<RowState>(EMPTY_ROW);
  function updateRow(platform: Platform, field: keyof RowState, value: string) {
    setRows((prev) => ({
      ...prev,
      [platform]: { ...(prev[platform] ?? EMPTY_ROW), [field]: value },
    }));
  }

  const links = isFixedMode
    ? requiredPlatforms
        .map((platform) => {
          const account = accountByPlatform.get(platform);
          if (!account) return null;
          const row = rows[platform] ?? EMPTY_ROW;
          return {
            linkedAccountId: account.id,
            postUrl: row.postUrl,
            captionUsed: row.captionUsed || undefined,
          };
        })
        .filter((l): l is NonNullable<typeof l> => l !== null)
    : freeAccountId
      ? [
          {
            linkedAccountId: freeAccountId,
            postUrl: freeRow.postUrl,
            captionUsed: freeRow.captionUsed || undefined,
          },
        ]
      : [];

  const expected = isFixedMode ? requiredPlatforms.length : 1;
  const linksFilled = links.filter((l) => l.postUrl.trim() !== "").length;
  const accountsReady = missingPlatforms.length === 0 && (isFixedMode || accounts.length > 0);
  const canSubmit = accountsReady && linksFilled === expected;
  const disabledReason =
    accountsReady && linksFilled < expected
      ? `${expected - linksFilled} of ${expected} post link${expected === 1 ? "" : "s"} still to add.`
      : null;

  function linkFields(
    key: string,
    platform: Platform,
    row: RowState,
    onChange: (field: keyof RowState, value: string) => void,
  ) {
    return (
      <>
        <Field name={`postUrl-${key}`} validate={validatePostUrl(platform)}>
          <FieldLabel>Post link</FieldLabel>
          <FieldInput
            type="url"
            inputMode="url"
            placeholder={`https://${PLATFORM_HOSTS[platform][0]}/...`}
            value={row.postUrl}
            onChange={(e) => onChange("postUrl", e.target.value)}
            required
          />
          <FieldError
            messages={{
              valueMissing: "Paste the link to your post",
              typeMismatch: "Paste the full link, starting with https://",
            }}
          />
        </Field>
        <Field name={`caption-${key}`}>
          <FieldLabel optional>Caption used</FieldLabel>
          <FieldInput
            value={row.captionUsed}
            onChange={(e) => onChange("captionUsed", e.target.value)}
            maxLength={2000}
          />
          <FieldError />
        </Field>
      </>
    );
  }

  return (
    <>
      <input type="hidden" name="campaignId" value={campaign.id} />
      <input type="hidden" name="linksJson" value={JSON.stringify(links)} />

      {missingPlatforms.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <span>
            You need a verified account for{" "}
            {missingPlatforms.map((p) => PLATFORM_LABELS[p]).join(", ")} on this campaign before you
            can submit.{" "}
            <Link href="/creator/accounts" className="underline underline-offset-4">
              Link one
            </Link>
            .
          </span>
        </p>
      )}

      {isFixedMode ? (
        <ol className="flex flex-col gap-4">
          {requiredPlatforms.map((platform, index) => {
            const account = accountByPlatform.get(platform);
            if (!account) return null;
            const row = rows[platform] ?? EMPTY_ROW;
            return (
              <li
                key={platform}
                className="flex flex-col gap-4 rounded-xl bg-card p-6 text-card-foreground shadow-card ring-1 ring-foreground/10"
              >
                <div className="flex items-center gap-2">
                  <span className="text-overline w-6 text-muted-foreground tabular-nums">
                    {index + 1}/{requiredPlatforms.length}
                  </span>
                  <PlatformIcon platform={platform} className="size-5" />
                  <span className="text-h6">{PLATFORM_LABELS[platform]}</span>
                  <span className="text-sm text-muted-foreground">@{account.handle}</span>
                </div>
                {linkFields(platform, platform, row, (field, value) =>
                  updateRow(platform, field, value),
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="flex flex-col gap-4 rounded-xl bg-card p-6 text-card-foreground shadow-card ring-1 ring-foreground/10">
          <Field name="account" className="max-w-md">
            <FieldLabel>Posted from</FieldLabel>
            {accounts.length === 0 ? (
              <p className="text-sm text-destructive">
                You don&apos;t have a verified account linked to this campaign yet.{" "}
                <Link href="/creator/accounts" className="underline underline-offset-4">
                  Link one
                </Link>
                .
              </p>
            ) : (
              <Select
                items={accounts.map((a) => ({
                  value: a.id,
                  label: `${PLATFORM_LABELS[a.platform]} · @${a.handle}`,
                }))}
                value={freeAccountId}
                onValueChange={(value) => setFreeAccountId(value ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {PLATFORM_LABELS[account.platform]} · @{account.handle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          {accounts.length > 0 &&
            linkFields(
              "free",
              accounts.find((a) => a.id === freeAccountId)?.platform ?? accounts[0].platform,
              freeRow,
              (field, value) => setFreeRow((r) => ({ ...r, [field]: value })),
            )}
        </div>
      )}

      {error && (
        <p className="flex items-start gap-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      <SubmitButton
        pending={pending}
        success={done}
        disabled={!canSubmit}
        disabledReason={disabledReason}
        pendingLabel="Submitting..."
        successLabel="Submitted"
      >
        Submit for review
      </SubmitButton>
    </>
  );
}
