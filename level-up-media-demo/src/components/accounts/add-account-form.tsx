"use client";

import { useState } from "react";
import { toast } from "sonner";
import { addLinkedAccount, type AccountActionState } from "@/actions/accounts";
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
import { FieldRow } from "@/components/forms/form-section";
import { PLATFORM_LABELS, withArticle } from "@/lib/platform";
import { useFormAction } from "@/hooks/use-form-action";
import type { Platform } from "@/generated/prisma/client";

const initialState: AccountActionState = {};

/** Where each platform's profile URLs live, so a pasted link is checked against the platform chosen. */
const PROFILE_HOSTS: Record<Platform, { hosts: string[]; example: string }> = {
  INSTAGRAM: { hosts: ["instagram.com"], example: "https://instagram.com/yourhandle" },
  TIKTOK: { hosts: ["tiktok.com"], example: "https://tiktok.com/@yourhandle" },
  YOUTUBE: { hosts: ["youtube.com", "youtu.be"], example: "https://youtube.com/@yourhandle" },
  FACEBOOK: { hosts: ["facebook.com", "fb.com"], example: "https://facebook.com/yourpage" },
  SNAPCHAT: { hosts: ["snapchat.com"], example: "https://snapchat.com/add/yourhandle" },
};

/**
 * Scoped to one campaign -- accounts are dedicated per campaign, so this
 * only offers platforms that campaign still needs an account for.
 */
export function AddAccountForm({
  campaignId,
  allowedPlatforms,
}: {
  campaignId: string;
  allowedPlatforms: Platform[];
}) {
  const [platform, setPlatform] = useState<Platform>(allowedPlatforms[0]);
  const [formKey, setFormKey] = useState(0);
  const [linked, setLinked] = useState(false);
  const { state, pending, onSubmit } = useFormAction(addLinkedAccount, initialState, {
    onSuccess: () => {
      setLinked(true);
      toast.success("Account linked -- an admin will verify it");
      // A fresh form for the next platform, after the check has shown.
      setTimeout(() => {
        setLinked(false);
        setFormKey((k) => k + 1);
      }, 1500);
    },
  });
  const profile = PROFILE_HOSTS[platform];

  return (
    <Form
      key={formKey}
      onSubmit={onSubmit}
      errors={state.fieldErrors}
      className="gap-4 rounded-xl bg-card p-6 text-card-foreground shadow-card ring-1 ring-foreground/10"
    >
      <input type="hidden" name="campaignId" value={campaignId} />
      <FieldRow>
        <Field name="platform">
          <FieldLabel>Platform</FieldLabel>
          <Select
            items={Object.fromEntries(allowedPlatforms.map((p) => [p, PLATFORM_LABELS[p]]))}
            value={platform}
            onValueChange={(value) => setPlatform((value as Platform) ?? allowedPlatforms[0])}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {allowedPlatforms.map((p) => (
                <SelectItem key={p} value={p}>
                  {PLATFORM_LABELS[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError />
        </Field>
        <Field name="handle">
          <FieldLabel>Handle</FieldLabel>
          <FieldInput
            placeholder="yourhandle"
            required
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
          />
          <FieldError messages={{ valueMissing: "Enter the account's handle" }} />
        </Field>
        <Field
          name="profileUrl"
          validate={(value) => {
            const raw = String(value ?? "").trim();
            if (!raw) return null;
            let host: string;
            try {
              host = new URL(raw).hostname.replace(/^www\./, "");
            } catch {
              return "Paste the full profile link, starting with https://";
            }
            const ok = profile.hosts.some((h) => host === h || host.endsWith(`.${h}`));
            return ok ? null : `That isn't ${withArticle(platform)} link`;
          }}
        >
          <FieldLabel>Profile link</FieldLabel>
          <FieldInput type="url" placeholder={profile.example} required maxLength={2000} />
          <FieldError
            messages={{
              valueMissing: "Paste your profile link",
              typeMismatch: "Paste the full link, starting with https://",
            }}
          />
        </Field>
      </FieldRow>
      <SubmitButton
        pending={pending}
        success={linked}
        pendingLabel="Linking..."
        successLabel="Linked"
      >
        Link account
      </SubmitButton>
    </Form>
  );
}
