"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { CampaignActionState } from "@/actions/campaigns";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Form } from "@/components/ui/form";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldTextarea,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MultiCombobox } from "@/components/ui/combobox";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExampleThumb } from "@/components/campaigns/example-gallery";
import { FieldRow, FormSection, FormSectionNav } from "@/components/forms/form-section";
import { UnsavedChangesBar, useFormDirty } from "@/components/forms/unsaved-changes-bar";
import { useFormAction } from "@/hooks/use-form-action";
import { PLATFORM_OPTIONS } from "@/lib/platform";
import { CAMPAIGN_STATUS_OPTIONS, PAY_MODEL_OPTIONS } from "@/lib/campaign";
import { countryNames } from "@/lib/geo";
import { centsToDollarsInput, dollarsToCents, formatCents } from "@/lib/money";
import {
  hasBasePay,
  hasCpm,
  monthlyAtCapCents,
  paysViewBonuses,
  rangeTopCents,
} from "@/lib/pay-structure";
import type {
  Campaign,
  CampaignContentExample,
  CampaignPayoutTier,
  CampaignSocialLink,
  CampaignStatus,
  PayModel,
  Platform,
} from "@/generated/prisma/client";
import { TARGET_GENDER_OPTIONS, normalizeTargetGender } from "@/lib/gender";
import { GenderSelect } from "@/components/forms/gender-select";

type TierRow = { minViews: string; payoutDollars: string };
type SocialLinkRow = { platform: Platform; url: string };
/**
 * A reference video as the form holds it: a pasted link, with whatever the
 * server already worked out about it, so a saved row shows its still.
 */
type ContentExampleRow = {
  kind: "LINK";
  url: string;
  platform: Platform | null;
  title: string | null;
  thumbnailUrl: string | null;
  embedUrl: string | null;
};

type CampaignWithRelations = Campaign & {
  tiers: CampaignPayoutTier[];
  socialLinks: CampaignSocialLink[];
  contentExamples: CampaignContentExample[];
  /// Used only to show the top of the pay range back to an admin. The
  /// offers themselves are edited on the Pay & trial tab.
  trial?: {
    maxDays: number | null;
    maxVideos: number | null;
    requiredVideos: number;
    requiredViews: number;
    payModel: PayModel;
    cpmCents: number | null;
    basePayCents: number | null;
  } | null;
  offers?: {
    rank: number;
    cpmCents: number | null;
    basePayCents: number | null;
  }[];
};

const initialState: CampaignActionState = {};

/**
 * Thirty-odd fields, so they're grouped into six sections an admin can jump
 * between rather than one scroll: which section a field is in decides
 * where a server error's red dot lands in the side nav.
 */
const SECTIONS = [
  {
    id: "brand",
    label: "Brand",
    fields: ["brandName", "websiteUrl", "description", "socialLinks"],
  },
  {
    id: "pay",
    label: "Pay & eligibility",
    fields: [
      "payModel",
      "cpmDollars",
      "basePayDollars",
      "payRangeTopDollars",
      "tiers",
      "budgetDollars",
      "minViewsThreshold",
      "viewLockDays",
      "perVideoCapDollars",
      "perPlatformCapDollars",
    ],
  },
  {
    id: "rules",
    label: "Content rules",
    fields: [
      "requiredPlatforms",
      "requiredHashtags",
      "captionRequirement",
      "linkInBioRequired",
      "contentExamples",
      "templateUrl",
      "tutorialUrl",
    ],
  },
  {
    id: "volume",
    label: "Volume & capacity",
    fields: [
      "maxPostsPerDay",
      "minVideosPerMonth",
      "maxVideosPerMonth",
      "maxApplicants",
      "creatorsWantedMin",
      "creatorsWantedMax",
    ],
  },
  {
    id: "audience",
    label: "Target audience",
    fields: ["targetLocations", "targetNiches", "targetAgeMin", "targetAgeMax", "targetGender"],
  },
  {
    id: "schedule",
    label: "Schedule & status",
    fields: ["startsAt", "endsAt", "status"],
  },
  {
    id: "trial",
    label: "Trial",
    fields: [
      "trialMaxDays",
      "trialMaxVideos",
      "trialRequiredVideos",
      "trialRequiredViews",
      "trialBaseDollars",
      "trialCpmDollars",
    ],
  },
] as const;

const num = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

/** "Max must be at least min" checks, phrased for the max field so the fix is obvious. */
function atLeast(minName: string, label: string) {
  return (value: unknown, values: Record<string, unknown>): string | null => {
    const max = num(value);
    const min = num(values[minName]);
    if (max === null || min === null) return null;
    return max < min ? `Must be at least the minimum (${min}) ${label}` : null;
  };
}

function validateListMax(max: number, what: string) {
  return (value: unknown): string | null => {
    const items = String(value ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return items.length > max ? `Up to ${max} ${what}` : null;
  };
}

export function CampaignForm({
  action,
  campaign,
  submitLabel,
}: {
  action: (prevState: CampaignActionState, formData: FormData) => Promise<CampaignActionState>;
  campaign?: CampaignWithRelations;
  submitLabel: string;
}) {
  const router = useRouter();
  const editing = campaign !== undefined;
  // The top of the range is the campaign's own column. Offer rank 1 is the
  // fallback for campaigns saved before that column existed, where the
  // ladder was the only place the figure lived.
  const topOffer = campaign?.offers?.find((o) => o.rank === 1) ?? null;
  const storedTop = campaign ? rangeTopCents(campaign) : null;
  const payRangeTop =
    storedTop ??
    (topOffer === null
      ? null
      : campaign?.payModel === "CPM_LINEAR"
        ? topOffer.cpmCents
        : topOffer.basePayCents);
  // Mirrored only so the monthly figure below can be derived live. These
  // drive no input's value, so the fields stay uncontrolled.
  const [baseLowInput, setBaseLowInput] = useState(centsToDollarsInput(campaign?.basePayCents));
  const [baseHighInput, setBaseHighInput] = useState(centsToDollarsInput(payRangeTop));
  const [maxVideosInput, setMaxVideosInput] = useState(String(campaign?.maxVideosPerMonth ?? 90));

  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [resetCount, setResetCount] = useState(0);
  // Remounts on reset, and when a save brings back the fresh campaign --
  // the fields are uncontrolled, so new defaults only land through a remount.
  const formKey = `${resetCount}:${campaign ? JSON.stringify(campaign) : "new"}`;
  const { dirty, markClean } = useFormDirty(formRef, formKey);
  const [savedTick, setSavedTick] = useState(0);
  const [created, setCreated] = useState(false);
  const { state, pending, onSubmit } = useFormAction(action, initialState, {
    onSuccess: () => {
      if (editing) {
        // The bar's own "Saved" is the confirmation; the action's
        // revalidation brings the saved campaign back as fresh defaults.
        markClean();
        setSavedTick((t) => t + 1);
      } else {
        // createCampaign redirects to the new campaign; this covers the beat before it lands.
        setCreated(true);
      }
    },
    onError: (result) => {
      const errored = Object.keys(result.fieldErrors ?? {});
      const section = SECTIONS.find((s) => s.fields.some((f) => errored.includes(f)));
      if (section)
        document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
  });

  // A new campaign is Active. Draft is the deliberate choice to hold one
  // back, not the thing an admin wants nine times out of ten -- and a
  // campaign nobody can see is indistinguishable from one that did not
  // save. The schema default stays DRAFT for code paths that create a
  // campaign without going through this form.
  const [status, setStatus] = useState<CampaignStatus>(campaign?.status ?? "ACTIVE");
  const [trialOn, setTrialOn] = useState(campaign?.trial != null);
  const [trialPayModel, setTrialPayModel] = useState<PayModel>(
    campaign?.trial?.payModel ?? "BASE_ONLY",
  );
  const [payModel, setPayModel] = useState<PayModel>(campaign?.payModel ?? "CPM_LINEAR");

  /**
   * What the deal is worth in a month -- the figure the team calls the
   * retainer, and the reason there is no retainer field to fill in.
   *
   * It multiplies the max videos a month and never the daily cap: a
   * campaign may let somebody post five in a day so they can catch up a
   * missed week, which is not permission to post 150 in a month.
   */
  const monthlyAtCap = (() => {
    const videos = Number(maxVideosInput);
    const low = dollarsToCents(baseLowInput);
    if (!Number.isFinite(videos) || videos <= 0 || low === undefined || low <= 0) return null;
    const high = dollarsToCents(baseHighInput);
    const lowMonth = monthlyAtCapCents({ payModel, basePayCents: low }, videos);
    if (lowMonth === null) return null;
    const highMonth =
      high !== undefined && high > low
        ? monthlyAtCapCents({ payModel, basePayCents: high }, videos)
        : null;
    const span =
      highMonth === null
        ? formatCents(lowMonth)
        : `${formatCents(lowMonth)}-${formatCents(highMonth)}`;
    return `${span} a month per creator, at ${videos.toLocaleString("en-US")} videos.`;
  })();

  const [tiers, setTiers] = useState<TierRow[]>(
    campaign?.tiers.length
      ? campaign.tiers.map((t) => ({
          minViews: String(t.minViews),
          payoutDollars: centsToDollarsInput(t.payoutCents),
        }))
      : [{ minViews: "", payoutDollars: "" }],
  );
  const [socialLinks, setSocialLinks] = useState<SocialLinkRow[]>(
    campaign?.socialLinks.map((s) => ({ platform: s.platform, url: s.url })) ?? [],
  );
  const [contentExamples, setContentExamples] = useState<ContentExampleRow[]>(
    campaign?.contentExamples
      .filter((e) => e.kind === "LINK")
      .map((e) => ({
        kind: "LINK" as const,
        url: e.url,
        platform: e.platform,
        title: e.title,
        thumbnailUrl: e.thumbnailUrl,
        embedUrl: e.embedUrl,
      })) ?? [],
  );
  const countries = useMemo(() => countryNames().map((n) => ({ value: n, label: n })), []);

  // Sections with a problem, for the nav's red dots: server errors by
  // field name, plus whatever the form's own validation flagged on the
  // last submit attempt (read from the DOM once that validation has run).
  const [clientErrored, setClientErrored] = useState<string[]>([]);
  const erroredSections = [
    ...new Set([
      ...SECTIONS.filter((s) => s.fields.some((f) => state.fieldErrors?.[f] !== undefined)).map(
        (s) => s.id,
      ),
      ...clientErrored,
    ]),
  ];
  function scanInvalidSections() {
    setClientErrored(
      SECTIONS.filter((s) =>
        document.getElementById(s.id)?.querySelector('[data-slot="field"][data-invalid]'),
      ).map((s) => s.id),
    );
  }

  function updateTier(index: number, field: keyof TierRow, value: string) {
    setTiers((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }
  function updateSocialLink(index: number, field: keyof SocialLinkRow, value: string) {
    setSocialLinks((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[11rem_minmax(0,1fr)] lg:items-start">
      <FormSectionNav
        sections={SECTIONS.map(({ id, label }) => ({ id, label }))}
        errored={erroredSections}
        className="-mx-4 flex-row overflow-x-auto px-4 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:px-0"
      />

      <div className="flex min-w-0 flex-col gap-6">
        <Form
          key={formKey}
          id={formId}
          ref={formRef}
          onSubmit={onSubmit}
          onSubmitCapture={() => setTimeout(scanInvalidSections, 50)}
          errors={state.fieldErrors}
          className="min-w-0 gap-6"
        >
          {/* 1. Brand */}
          <FormSection id="brand" title="Brand">
            <FieldRow>
              <Field name="brandName">
                <FieldLabel>Brand name</FieldLabel>
                <FieldInput defaultValue={campaign?.brandName} required maxLength={100} />
                <FieldError messages={{ valueMissing: "Enter the brand's name" }} />
              </Field>
              <Field name="websiteUrl">
                <FieldLabel optional>Website</FieldLabel>
                <FieldInput
                  type="url"
                  placeholder="https://"
                  defaultValue={campaign?.websiteUrl ?? ""}
                  maxLength={2000}
                />
                <FieldError
                  messages={{
                    typeMismatch: "Enter a full link, starting with https://",
                  }}
                />
              </Field>
            </FieldRow>
            <Field name="description">
              <FieldLabel>About the brand</FieldLabel>
              <FieldTextarea
                rows={4}
                defaultValue={campaign?.description}
                required
                maxLength={5000}
              />
              <FieldError messages={{ valueMissing: "Add a short description" }} />
            </Field>

            <div className="flex flex-col gap-2">
              <Label>
                Brand social links{" "}
                <span className="text-xs font-normal text-muted-foreground">Optional</span>
              </Label>
              <div className="flex flex-col gap-2">
                {socialLinks.map((link, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <Select
                      items={Object.fromEntries(PLATFORM_OPTIONS)}
                      value={link.platform}
                      onValueChange={(value) =>
                        updateSocialLink(index, "platform", value ?? "INSTAGRAM")
                      }
                    >
                      <SelectTrigger className="w-32 shrink-0" aria-label="Platform">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PLATFORM_OPTIONS.map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Field name={`socialLink-${index}`} className="min-w-0 flex-1 gap-1">
                      <FieldInput
                        type="url"
                        value={link.url}
                        onChange={(e) => updateSocialLink(index, "url", e.target.value)}
                        placeholder="https://instagram.com/brand"
                        aria-label="Profile link"
                        required
                      />
                      <FieldError
                        messages={{
                          valueMissing: "Paste the profile link, or remove the row",
                          typeMismatch: "Enter a full link, starting with https://",
                        }}
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove link"
                      onClick={() => setSocialLinks((rows) => rows.filter((_, i) => i !== index))}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))}
                {state.fieldErrors?.socialLinks && (
                  <p className="text-xs text-destructive">{state.fieldErrors.socialLinks}</p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={() =>
                    setSocialLinks((rows) => [...rows, { platform: "INSTAGRAM", url: "" }])
                  }
                >
                  <Plus aria-hidden /> Add social link
                </Button>
              </div>
              <input type="hidden" name="socialLinksJson" value={JSON.stringify(socialLinks)} />
            </div>
          </FormSection>

          {/* 2. Pay & eligibility */}
          <FormSection id="pay" title="Pay & eligibility">
            <FieldRow>
              <Field name="payModel">
                <FieldLabel>Pay model</FieldLabel>
                <Select
                  items={Object.fromEntries(PAY_MODEL_OPTIONS)}
                  value={payModel}
                  onValueChange={(value) => setPayModel(value as PayModel)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAY_MODEL_OPTIONS.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {hasBasePay(payModel) && (
                <Field name="basePayDollars">
                  <FieldLabel>Lowest pay per video</FieldLabel>
                  <FieldInput
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="15.00"
                    defaultValue={centsToDollarsInput(campaign?.basePayCents)}
                    onChange={(e) => setBaseLowInput(e.target.value)}
                    required
                  />
                  <FieldError
                    messages={{
                      valueMissing: "Enter the per-video amount",
                      rangeUnderflow: "Per-video pay has to be more than $0",
                    }}
                  />
                </Field>
              )}

              {hasBasePay(payModel) && (
                <Field name="payRangeTopDollars">
                  <FieldLabel optional>Highest pay per video</FieldLabel>
                  <FieldInput
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="20.00"
                    defaultValue={centsToDollarsInput(payRangeTop)}
                    onChange={(e) => setBaseHighInput(e.target.value)}
                  />
                  <FieldError />
                </Field>
              )}

              {hasCpm(payModel) && (
                <Field name="cpmDollars">
                  <FieldLabel>{payModel === "CPM_LINEAR" ? "Lowest CPM" : "CPM"}</FieldLabel>
                  <FieldInput
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="1.50"
                    defaultValue={centsToDollarsInput(campaign?.cpmCents)}
                    required
                  />
                  <FieldError
                    messages={{
                      valueMissing: "Enter the CPM",
                      rangeUnderflow: "CPM has to be more than $0",
                    }}
                  />
                </Field>
              )}

              {payModel === "CPM_LINEAR" && (
                <Field name="payRangeTopDollars">
                  <FieldLabel optional>Highest CPM</FieldLabel>
                  <FieldInput
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="3.00"
                    defaultValue={centsToDollarsInput(payRangeTop)}
                  />
                  <FieldError />
                </Field>
              )}
            </FieldRow>

            {monthlyAtCap !== null && <p className="text-sm font-medium">{monthlyAtCap}</p>}

            {paysViewBonuses(payModel) && (
              <div className="flex flex-col gap-2">
                <Label>View bonuses</Label>
                <div className="flex flex-col gap-2">
                  {tiers.map((tier, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <Field name={`tierViews-${index}`} className="w-32 gap-1">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          placeholder="Min views"
                          aria-label={`Bonus ${index + 1} minimum views`}
                          value={tier.minViews}
                          onChange={(e) => updateTier(index, "minViews", e.target.value)}
                          required
                        />
                        <FieldError messages={{ valueMissing: "Views" }} />
                      </Field>
                      <Field name={`tierPay-${index}`} className="w-32 gap-1">
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          placeholder="Payout $"
                          aria-label={`Bonus ${index + 1} payout in dollars`}
                          value={tier.payoutDollars}
                          onChange={(e) => updateTier(index, "payoutDollars", e.target.value)}
                          required
                        />
                        <FieldError messages={{ valueMissing: "Payout" }} />
                      </Field>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remove bonus"
                        disabled={tiers.length === 1}
                        onClick={() => setTiers((rows) => rows.filter((_, i) => i !== index))}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  ))}
                </div>
                {state.fieldErrors?.tiers && (
                  <p className="text-xs text-destructive">{state.fieldErrors.tiers}</p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={() => setTiers((rows) => [...rows, { minViews: "", payoutDollars: "" }])}
                >
                  <Plus aria-hidden /> Add bonus
                </Button>
                <input type="hidden" name="tiersJson" value={JSON.stringify(tiers)} />
              </div>
            )}

            <FieldRow>
              <Field name="budgetDollars">
                <FieldLabel>Budget</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  defaultValue={centsToDollarsInput(campaign?.budgetCents)}
                  required
                />
                <FieldError
                  messages={{
                    valueMissing: "Enter the budget",
                    rangeUnderflow: "Budget can't be negative",
                  }}
                />
              </Field>
              <Field name="minViewsThreshold">
                <FieldLabel>Minimum views to earn</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  defaultValue={campaign?.minViewsThreshold ?? 1000}
                  required
                />
                <FieldError
                  messages={{
                    valueMissing: "Enter a number (0 for none)",
                    rangeUnderflow: "Can't be negative",
                  }}
                />
              </Field>
              <Field name="viewLockDays">
                <FieldLabel>View lock</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.viewLockDays ?? 14}
                  required
                />
                <FieldError
                  messages={{
                    valueMissing: "Enter the lock period",
                    rangeUnderflow: "At least 1 day",
                  }}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field name="perVideoCapDollars">
                <FieldLabel optional>Cap per video</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  defaultValue={centsToDollarsInput(campaign?.perVideoCapCents)}
                />
                <FieldError messages={{ rangeUnderflow: "Can't be negative" }} />
              </Field>
              <Field name="perPlatformCapDollars">
                <FieldLabel optional>Cap per creator</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  defaultValue={centsToDollarsInput(campaign?.perPlatformCapCents)}
                />
                <FieldError messages={{ rangeUnderflow: "Can't be negative" }} />
              </Field>
            </FieldRow>
          </FormSection>

          {/* 3. Content rules */}
          <FormSection id="rules" title="Content rules">
            <div className="flex flex-col gap-2">
              <Label>Required platforms</Label>
              <div className="flex flex-wrap gap-4">
                {PLATFORM_OPTIONS.map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-sm font-normal">
                    <Checkbox
                      name="requiredPlatforms"
                      value={value}
                      defaultChecked={campaign?.requiredPlatforms.includes(value as Platform)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <FieldRow>
              <Field name="requiredHashtags" validate={validateListMax(50, "hashtags")}>
                <FieldLabel optional>Required hashtags</FieldLabel>
                <FieldInput
                  placeholder="#ad, #vanguard"
                  defaultValue={campaign?.requiredHashtags.join(", ")}
                />
                <FieldError />
              </Field>
              <Field name="captionRequirement">
                <FieldLabel optional>Caption requirement</FieldLabel>
                <FieldInput defaultValue={campaign?.captionRequirement ?? ""} maxLength={500} />
                <FieldError />
              </Field>
            </FieldRow>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox name="linkInBioRequired" defaultChecked={campaign?.linkInBioRequired} />
              Link in bio required
            </label>

            <div className="flex flex-col gap-2">
              <Label>
                Content examples{" "}
                <span className="text-xs font-normal text-muted-foreground">Optional</span>
              </Label>
              <div className="flex flex-col gap-2">
                {contentExamples.map((example, index) => (
                  <div key={index} className="flex items-start gap-2">
                    {/* The still, once the server has seen the link. */}
                    <ExampleThumb
                      item={example}
                      showPlay={false}
                      className="mt-0.5 h-12 w-8 shrink-0 rounded-md ring-1 ring-foreground/10"
                    />
                    <Field name={`contentExample-${index}`} className="min-w-0 flex-1 gap-1">
                      <FieldInput
                        type="url"
                        value={example.url}
                        onChange={(e) =>
                          setContentExamples((rows) =>
                            rows.map((row, i) =>
                              i === index
                                ? {
                                    kind: "LINK",
                                    url: e.target.value,
                                    platform: null,
                                    title: null,
                                    thumbnailUrl: null,
                                    embedUrl: null,
                                  }
                                : row,
                            ),
                          )
                        }
                        placeholder="https://tiktok.com/@creator/video/..."
                        aria-label={`Example ${index + 1} link`}
                        required
                      />
                      {example.title && <FieldDescription>{example.title}</FieldDescription>}
                      <FieldError
                        messages={{
                          valueMissing: "Paste the link, or remove the row",
                          typeMismatch: "Enter a full link, starting with https://",
                        }}
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove example"
                      onClick={() =>
                        setContentExamples((rows) => rows.filter((_, i) => i !== index))
                      }
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))}
                {state.fieldErrors?.contentExamples && (
                  <p className="text-xs text-destructive">{state.fieldErrors.contentExamples}</p>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 self-start"
                  onClick={() =>
                    setContentExamples((rows) => [
                      ...rows,
                      {
                        kind: "LINK",
                        url: "",
                        platform: null,
                        title: null,
                        thumbnailUrl: null,
                        embedUrl: null,
                      },
                    ])
                  }
                >
                  <Plus aria-hidden /> Add a link
                </Button>
              </div>
              <input
                type="hidden"
                name="contentExamplesJson"
                value={JSON.stringify(
                  contentExamples.map((row) => ({ kind: "LINK", url: row.url })),
                )}
              />
            </div>
            <FieldRow>
              <Field name="templateUrl">
                <FieldLabel optional>Template</FieldLabel>
                <FieldInput
                  type="url"
                  placeholder="https://"
                  defaultValue={campaign?.templateUrl ?? ""}
                />
                <FieldError
                  messages={{
                    typeMismatch: "Enter a full link, starting with https://",
                  }}
                />
              </Field>
              <Field name="tutorialUrl">
                <FieldLabel optional>Tutorial</FieldLabel>
                <FieldInput
                  type="url"
                  placeholder="https://"
                  defaultValue={campaign?.tutorialUrl ?? ""}
                />
                <FieldError
                  messages={{
                    typeMismatch: "Enter a full link, starting with https://",
                  }}
                />
              </Field>
            </FieldRow>
          </FormSection>

          {/* 4. Volume & capacity */}
          <FormSection id="volume" title="Volume & capacity">
            <FieldRow>
              <Field name="minVideosPerMonth">
                <FieldLabel>Min videos per month</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.minVideosPerMonth ?? 10}
                  required
                />
                <FieldError
                  messages={{
                    valueMissing: "Enter a number",
                    rangeUnderflow: "At least 1",
                  }}
                />
              </Field>
              <Field name="maxVideosPerMonth" validate={atLeast("minVideosPerMonth", "videos")}>
                <FieldLabel>Max videos per month</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.maxVideosPerMonth ?? 90}
                  onChange={(e) => setMaxVideosInput(e.target.value)}
                  required
                />
                <FieldError
                  messages={{
                    valueMissing: "Enter a number",
                    rangeUnderflow: "At least 1",
                  }}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field name="maxPostsPerDay">
                <FieldLabel optional>Max videos per day</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.maxPostsPerDay ?? ""}
                />
                <FieldError messages={{ rangeUnderflow: "At least 1" }} />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field name="maxApplicants">
                <FieldLabel optional>Max applicants</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.maxApplicants ?? ""}
                />
                <FieldError messages={{ rangeUnderflow: "At least 1" }} />
              </Field>
              <Field name="creatorsWantedMin">
                <FieldLabel optional>Creators wanted, min</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.creatorsWantedMin ?? ""}
                />
                <FieldError messages={{ rangeUnderflow: "At least 1" }} />
              </Field>
              <Field name="creatorsWantedMax" validate={atLeast("creatorsWantedMin", "creators")}>
                <FieldLabel optional>Creators wanted, max</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  defaultValue={campaign?.creatorsWantedMax ?? ""}
                />
                <FieldError messages={{ rangeUnderflow: "At least 1" }} />
              </Field>
            </FieldRow>
          </FormSection>

          {/* 5. Target audience */}
          <FormSection id="audience" title="Target audience">
            <FieldRow>
              {/* No Field name: the picker submits its own comma-joined input under targetLocations. */}
              <Field>
                <FieldLabel optional>Locations</FieldLabel>
                <MultiCombobox
                  items={countries}
                  name="targetLocations"
                  defaultValue={campaign?.targetLocations ?? []}
                  placeholder="Type a country"
                  emptyLabel="No country by that name"
                />
              </Field>
              <Field name="targetNiches" validate={validateListMax(50, "niches")}>
                <FieldLabel optional>Niches</FieldLabel>
                <FieldInput
                  placeholder="Tech, Study, Lifestyle"
                  defaultValue={campaign?.targetNiches.join(", ")}
                />
                <FieldError />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field name="targetAgeMin">
                <FieldLabel optional>Age from</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  step="1"
                  defaultValue={campaign?.targetAgeMin ?? ""}
                />
                <FieldError
                  messages={{
                    rangeUnderflow: "At least 1",
                    rangeOverflow: "Up to 120",
                  }}
                />
              </Field>
              <Field name="targetAgeMax" validate={atLeast("targetAgeMin", "years")}>
                <FieldLabel optional>Age to</FieldLabel>
                <FieldInput
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  step="1"
                  defaultValue={campaign?.targetAgeMax ?? ""}
                />
                <FieldError
                  messages={{
                    rangeUnderflow: "At least 1",
                    rangeOverflow: "Up to 120",
                  }}
                />
              </Field>
              <Field name="targetGender">
                <FieldLabel optional>Gender</FieldLabel>
                <GenderSelect
                  options={TARGET_GENDER_OPTIONS}
                  defaultValue={normalizeTargetGender(campaign?.targetGender)}
                  anyLabel="Any"
                  ariaLabel="Target gender"
                />
                <FieldError />
              </Field>
            </FieldRow>
          </FormSection>

          {/* 6. Schedule & status */}
          <FormSection id="schedule" title="Schedule & status">
            <FieldRow>
              <Field name="startsAt">
                <FieldLabel optional>Starts</FieldLabel>
                <FieldInput
                  type="date"
                  defaultValue={campaign?.startsAt?.toISOString().slice(0, 10)}
                />
                <FieldError />
              </Field>
              <Field
                name="endsAt"
                validate={(value, values) => {
                  const end = String(value ?? "");
                  const start = String(values.startsAt ?? "");
                  return end && start && end < start ? "Ends before it starts" : null;
                }}
              >
                <FieldLabel optional>Ends</FieldLabel>
                <FieldInput
                  type="date"
                  defaultValue={campaign?.endsAt?.toISOString().slice(0, 10)}
                />
                <FieldError />
              </Field>
              <Field name="status">
                <FieldLabel>Status</FieldLabel>
                <Select
                  items={Object.fromEntries(CAMPAIGN_STATUS_OPTIONS)}
                  value={status}
                  onValueChange={(value) => setStatus(value as CampaignStatus)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CAMPAIGN_STATUS_OPTIONS.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError />
              </Field>
            </FieldRow>
          </FormSection>

          {/* 7. Trial */}
          <FormSection id="trial" title="Trial">
            {/* A hidden mirror of the switch, so what posts is exactly what
                the toggle shows rather than whatever a checkbox serialises. */}
            <input type="hidden" name="trialEnabled" value={trialOn ? "on" : "off"} />

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={trialOn}
                onCheckedChange={(checked) => setTrialOn(checked === true)}
              />
              This campaign runs a trial
            </label>

            {trialOn && (
              <>
                <FieldRow>
                  <Field name="trialMaxDays">
                    <FieldLabel optional>Days</FieldLabel>
                    <FieldInput
                      type="number"
                      min="1"
                      placeholder="14"
                      defaultValue={campaign?.trial?.maxDays ?? ""}
                    />
                    <FieldError />
                  </Field>
                  <Field name="trialMaxVideos">
                    <FieldLabel optional>Videos allowed</FieldLabel>
                    <FieldInput
                      type="number"
                      min="1"
                      placeholder="3"
                      defaultValue={campaign?.trial?.maxVideos ?? ""}
                    />
                    <FieldError />
                  </Field>
                </FieldRow>

                <FieldRow>
                  <Field name="trialRequiredVideos">
                    <FieldLabel>Videos to pass</FieldLabel>
                    <FieldInput
                      type="number"
                      min="1"
                      defaultValue={campaign?.trial?.requiredVideos ?? 1}
                      required
                    />
                    <FieldError messages={{ valueMissing: "At least one video" }} />
                  </Field>
                  <Field name="trialRequiredViews">
                    <FieldLabel optional>Views each</FieldLabel>
                    <FieldInput
                      type="number"
                      min="0"
                      defaultValue={campaign?.trial?.requiredViews ?? 0}
                    />
                    <FieldError />
                  </Field>
                </FieldRow>

                <FieldRow>
                  <Field name="trialPayModel">
                    <FieldLabel>Trial pay</FieldLabel>
                    <Select
                      items={Object.fromEntries(PAY_MODEL_OPTIONS)}
                      value={trialPayModel}
                      onValueChange={(value) => setTrialPayModel(value as PayModel)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAY_MODEL_OPTIONS.map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError />
                  </Field>
                </FieldRow>

                {/* One box per amount the model pays: "base + CPM" needs both. */}
                <FieldRow>
                  {hasBasePay(trialPayModel) && (
                    <Field name="trialBaseDollars">
                      <FieldLabel>Trial pay per video ($)</FieldLabel>
                      <FieldInput
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        defaultValue={centsToDollarsInput(campaign?.trial?.basePayCents)}
                      />
                      <FieldError />
                    </Field>
                  )}
                  {hasCpm(trialPayModel) && (
                    <Field name="trialCpmDollars">
                      <FieldLabel>Trial CPM ($ per 1,000 views)</FieldLabel>
                      <FieldInput
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        defaultValue={centsToDollarsInput(campaign?.trial?.cpmCents)}
                      />
                      <FieldError />
                    </Field>
                  )}
                </FieldRow>
              </>
            )}
          </FormSection>

          {state.error && !state.fieldErrors && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}

          {editing ? (
            <SubmitButton pending={pending} disabled={!dirty} disabledReason="Nothing changed yet.">
              {submitLabel}
            </SubmitButton>
          ) : (
            <div className="sticky bottom-4 z-30 flex justify-end">
              <div className="flex items-center gap-2 rounded-xl bg-popover p-2 shadow-modal ring-1 ring-foreground/10">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => router.push("/admin/campaigns")}
                  disabled={pending}
                >
                  Cancel
                </Button>
                <SubmitButton
                  pending={pending}
                  success={created}
                  pendingLabel="Creating..."
                  successLabel="Created"
                  className="min-w-36"
                >
                  {submitLabel}
                </SubmitButton>
              </div>
            </div>
          )}
        </Form>
        {editing && (
          <UnsavedChangesBar
            visible={dirty}
            pending={pending}
            savedTick={savedTick}
            formId={formId}
            onReset={() => {
              markClean();
              setResetCount((k) => k + 1);
            }}
          />
        )}
      </div>
    </div>
  );
}
