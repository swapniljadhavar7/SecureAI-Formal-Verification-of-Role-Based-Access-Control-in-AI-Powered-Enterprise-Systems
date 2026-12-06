"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Form as FormPrimitive } from "@base-ui/react/form";
import { submitCreatorIntake, type IntakeActionState } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldTextarea,
} from "@/components/ui/field";
import { ChoicePills } from "@/components/ui/choice-pills";
import { Combobox } from "@/components/ui/combobox";
import { SubmitButton } from "@/components/ui/submit-button";
import { Stepper } from "@/components/forms/stepper";
import { FieldRow, FormSection } from "@/components/forms/form-section";
import { UnsavedChangesBar, useFormDirty } from "@/components/forms/unsaved-changes-bar";
import { countryCodeFor, countryName, countryNames } from "@/lib/geo";
import { UGC_EXPERIENCE_OPTIONS, VIEWS_GENERATED_OPTIONS } from "@/lib/creator-profile";
import { GENDER_OPTIONS, normalizeGender } from "@/lib/gender";
import { GenderSelect } from "@/components/forms/gender-select";
import type { UgcExperience, ViewsGenerated } from "@/generated/prisma/client";

const initialState: IntakeActionState = {};

export type IntakeDefaults = {
  displayName: string;
  phone: string | null;
  ugcExperience: UgcExperience | null;
  viewsGenerated: ViewsGenerated | null;
  viralVideoUrls: string[];
  topAccountUrls: string[];
  portfolioUrl: string | null;
  country: string | null;
  age: number | null;
  gender: string | null;
  niches: string[];
};

/**
 * The form in three parts. Onboarding walks through them one screen at a
 * time (3-4 fields each, with the stepper showing how far there is to
 * go); settings shows all three as sections, since someone changing one
 * answer shouldn't have to click through the other two.
 */
const STEPS = [
  {
    id: "about",
    label: "About you",
    fields: ["displayName", "phone", "ugcExperience", "viewsGenerated"],
  },
  {
    id: "work",
    label: "Your work",
    fields: ["viralVideoUrls", "topAccountUrls", "portfolioUrl"],
  },
  {
    // "Your bio", not "Your audience": every field here describes the
    // creator, not the people watching them.
    id: "bio",
    label: "Your bio",
    fields: ["country", "age", "gender", "niches"],
  },
] as const;

const URL_LINE = /^https?:\/\/\S+$/i;

/** Every non-empty line must be a full link -- a bare "@handle" can't be opened or scraped. */
function validateLinkLines(value: unknown): string | null {
  const lines = String(value ?? "")
    .split(/[\n,]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 20) return "Up to 20 links here -- keep the best ones";
  const bad = lines.find((l) => !URL_LINE.test(l));
  return bad ? `"${bad.slice(0, 40)}" isn't a full link -- start it with https://` : null;
}

function validateNiches(value: unknown): string | null {
  const items = String(value ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  if (items.length > 20) return "Up to 20 niches";
  const long = items.find((n) => n.length > 50);
  return long ? `"${long.slice(0, 20)}..." is too long for a niche` : null;
}

export function CreatorIntakeForm({
  defaults,
  mode,
  firstStepExtra,
}: {
  defaults: IntakeDefaults;
  mode: "onboarding" | "settings";
  /** Shown with the first onboarding step, outside this form (the avatar picker is its own form). */
  firstStepExtra?: React.ReactNode;
}) {
  const router = useRouter();
  const [state, setState] = useState<IntakeActionState>(initialState);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const actionsRef = useRef<FormPrimitive.Actions>(null);
  const [step, setStep] = useState(0);
  const formId = useId();
  const [resetCount, setResetCount] = useState(0);
  // Remounts on reset, and when a save brings back fresh defaults -- the
  // fields are uncontrolled, so new defaults only land through a remount.
  const formKey = `${resetCount}:${JSON.stringify(defaults)}`;
  const { dirty, markClean } = useFormDirty(formRef, formKey);
  const [savedTick, setSavedTick] = useState(0);

  // Runs only once the form's own validation has passed (Base UI's Form
  // calls onSubmit after checking every field). A save confirms and, for
  // onboarding, moves on; a per-field error from the server jumps to the
  // step that field is on.
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await submitCreatorIntake(initialState, formData);
      setState(result);
      if (result.saved) {
        if (mode === "onboarding") {
          toast.success("You're all set");
          router.push("/creator");
        } else {
          // The bar's own "Saved" is the confirmation; a toast on top would say it twice.
          markClean();
          setSavedTick((t) => t + 1);
        }
        return;
      }
      if (result.error) toast.error(result.error);
      if (result.fieldErrors) {
        const errored = Object.keys(result.fieldErrors);
        const index = STEPS.findIndex((s) => s.fields.some((f) => errored.includes(f)));
        if (index >= 0) setStep(index);
      }
    });
  }

  const countries = useMemo(() => countryNames().map((n) => ({ value: n, label: n })), []);
  // A location typed before there was a picker ("Austin, TX, USA") is
  // shown as the country it resolves to, so the picker starts on it.
  const defaultCountry = useMemo(() => {
    const code = countryCodeFor(defaults.country);
    return code ? countryName(code) : (defaults.country ?? null);
  }, [defaults.country]);

  /**
   * Validates one step's fields and returns the first that failed, if any.
   * Validation state lands after a render, hence the tick before reading it.
   */
  async function firstInvalidIn(index: number): Promise<HTMLElement | null> {
    STEPS[index].fields.forEach((name) => actionsRef.current?.validate(name));
    await new Promise((r) => setTimeout(r, 0));
    return (
      formRef.current?.querySelector<HTMLElement>(
        `[data-step="${index}"] [data-slot="field"][data-invalid]`,
      ) ?? null
    );
  }

  async function next() {
    const invalid = await firstInvalidIn(step);
    if (invalid) {
      invalid.querySelector<HTMLElement>("input, textarea, [role=radio], [role=combobox]")?.focus();
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * The last step's button: an earlier step could still be wrong (a server
   * error, say) and a hidden field can't show its message, so every step
   * is checked in order and the first bad one is brought back on screen.
   */
  async function finish() {
    for (let i = 0; i <= step; i++) {
      const invalid = await firstInvalidIn(i);
      if (invalid) {
        setStep(i);
        invalid
          .querySelector<HTMLElement>("input, textarea, [role=radio], [role=combobox]")
          ?.focus();
        return;
      }
    }
    formRef.current?.requestSubmit();
  }

  const stepper = mode === "onboarding";
  const isLast = step === STEPS.length - 1;

  const sectionProps = (index: number) => ({
    "data-step": index,
    hidden: stepper && step !== index,
  });

  return (
    <div className="flex flex-col gap-6">
      {stepper && (
        <Stepper
          steps={STEPS.map((s) => s.label)}
          current={step}
          onSelect={(i) => {
            if (i <= step) setStep(i);
          }}
        />
      )}
      {stepper && step === 0 && firstStepExtra}

      <Form
        key={formKey}
        id={formId}
        ref={formRef}
        actionsRef={actionsRef}
        onSubmit={submit}
        errors={state.fieldErrors}
        className="gap-6"
      >
        <div {...sectionProps(0)}>
          <FormSection id="about" title="About you">
            <Field name="displayName" className="max-w-sm">
              <FieldLabel>Your name</FieldLabel>
              <FieldInput
                defaultValue={defaults.displayName}
                required
                maxLength={120}
                autoComplete="name"
              />
              <FieldDescription>Brands and admins see this name.</FieldDescription>
              <FieldError messages={{ valueMissing: "Enter your name" }} />
            </Field>

            <Field name="phone" className="max-w-sm">
              <FieldLabel>Phone number</FieldLabel>
              <FieldInput
                type="tel"
                defaultValue={defaults.phone ?? ""}
                required
                maxLength={32}
                autoComplete="tel"
                placeholder="+1 555 123 4567"
              />
              <FieldDescription>Only admins see it.</FieldDescription>
              <FieldError messages={{ valueMissing: "Enter your phone number" }} />
            </Field>
            <Field name="ugcExperience">
              <FieldLabel>How long have you been doing UGC?</FieldLabel>
              <ChoicePills
                options={UGC_EXPERIENCE_OPTIONS}
                defaultValue={defaults.ugcExperience}
                required
              />
              <FieldError messages={{ valueMissing: "Pick one" }} />
            </Field>
            <Field name="viewsGenerated">
              <FieldLabel>How many views have you generated?</FieldLabel>
              <ChoicePills
                options={VIEWS_GENERATED_OPTIONS}
                defaultValue={defaults.viewsGenerated}
                required
              />
              <FieldError messages={{ valueMissing: "Pick one" }} />
            </Field>
          </FormSection>
        </div>

        <div {...sectionProps(1)}>
          <FormSection id="work" title="Your work">
            <Field name="viralVideoUrls" validate={validateLinkLines}>
              <FieldLabel optional>Your most viral videos</FieldLabel>
              <FieldTextarea
                rows={3}
                placeholder={"https://tiktok.com/@you/video/123\nhttps://instagram.com/reel/abc"}
                defaultValue={defaults.viralVideoUrls.join("\n")}
              />
              <FieldError />
            </Field>
            <Field name="topAccountUrls" validate={validateLinkLines}>
              <FieldLabel optional>Your most successful accounts</FieldLabel>
              <FieldTextarea
                rows={3}
                placeholder={"https://tiktok.com/@you\nhttps://youtube.com/@you"}
                defaultValue={defaults.topAccountUrls.join("\n")}
              />
              <FieldError />
            </Field>
            <Field name="portfolioUrl" className="max-w-md">
              <FieldLabel optional>Portfolio</FieldLabel>
              <FieldInput
                type="url"
                placeholder="https://"
                defaultValue={defaults.portfolioUrl ?? ""}
                maxLength={2000}
              />
              <FieldError
                messages={{
                  typeMismatch: "Enter a full link, starting with https://",
                }}
              />
            </Field>
          </FormSection>
        </div>

        <div {...sectionProps(2)}>
          <FormSection id="bio" title="Your bio">
            <FieldRow>
              <Field name="country">
                <FieldLabel optional>Country</FieldLabel>
                <Combobox
                  items={countries}
                  defaultValue={defaultCountry}
                  placeholder="Start typing"
                  emptyLabel="No country by that name"
                />
                <FieldError />
              </Field>
              <Field name="age">
                <FieldLabel optional>Age</FieldLabel>
                <FieldInput type="number" min={1} max={120} defaultValue={defaults.age ?? ""} />
                <FieldError
                  messages={{
                    rangeOverflow: "Enter your real age",
                    rangeUnderflow: "Enter your real age",
                  }}
                />
              </Field>
              <Field name="gender">
                <FieldLabel optional>Gender</FieldLabel>
                <GenderSelect
                  options={GENDER_OPTIONS}
                  defaultValue={normalizeGender(defaults.gender)}
                  ariaLabel="Gender"
                />
                <FieldError />
              </Field>
            </FieldRow>
            <Field name="niches" validate={validateNiches}>
              <FieldLabel optional>Niches</FieldLabel>
              <FieldInput
                placeholder="Tech, Study, Lifestyle"
                defaultValue={defaults.niches.join(", ")}
              />
              <FieldError />
            </Field>
          </FormSection>
        </div>

        {stepper ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || pending}
            >
              <ArrowLeft aria-hidden /> Back
            </Button>
            {isLast ? (
              <SubmitButton
                type="button"
                pending={pending}
                pendingLabel="Finishing..."
                successLabel="Done"
                onClick={() => void finish()}
              >
                Finish setup
              </SubmitButton>
            ) : (
              <Button type="button" onClick={() => void next()}>
                Next <ArrowRight aria-hidden />
              </Button>
            )}
          </div>
        ) : (
          <SubmitButton
            pending={pending}
            disabled={!dirty}
            disabledReason="Nothing changed yet."
            pendingLabel="Saving..."
          >
            Save changes
          </SubmitButton>
        )}
      </Form>
      {!stepper && (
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
  );
}
