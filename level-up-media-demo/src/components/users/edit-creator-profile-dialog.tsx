"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { updateCreatorProfile } from "@/actions/users";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Field, FieldError, FieldInput, FieldLabel } from "@/components/ui/field";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { FieldRow } from "@/components/forms/form-section";
import { countryCodeFor, countryName, countryNames } from "@/lib/geo";
import { GENDER_OPTIONS, normalizeGender } from "@/lib/gender";
import { GenderSelect } from "@/components/forms/gender-select";

type Profile = {
  userId: string;
  displayName: string;
  country: string | null;
  age: number | null;
  gender: string | null;
  niches: string[];
};

/** The admin's edit of a creator: who they are. */
export function EditCreatorProfileDialog({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const formId = `edit-creator-${profile.userId}`;
  const countries = useMemo(() => countryNames().map((n) => ({ value: n, label: n })), []);
  const defaultCountry = useMemo(() => {
    const code = countryCodeFor(profile.country);
    return code ? countryName(code) : profile.country;
  }, [profile.country]);

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    startTransition(async () => {
      const result = await updateCreatorProfile(profile.userId, {
        displayName: text("displayName"),
        country: text("country") || null,
        age: text("age") ? Number(text("age")) : null,
        gender: text("gender") || null,
        niches: text("niches")
          .split(",")
          .map((n) => n.trim())
          .filter(Boolean),
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Profile updated");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Edit profile
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit creator profile</DialogTitle>
          <DialogDescription>
            Changes take effect immediately. Email can&apos;t be changed here since it&apos;s how
            this account signs in.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {open && (
            <Form id={formId} onSubmit={save} className="gap-6">
              <section className="flex flex-col gap-4" aria-labelledby={`${formId}-profile`}>
                <h3 id={`${formId}-profile`} className="text-overline text-muted-foreground">
                  Profile
                </h3>
                <Field name="displayName">
                  <FieldLabel>Display name</FieldLabel>
                  <FieldInput defaultValue={profile.displayName} required maxLength={120} />
                  <FieldError messages={{ valueMissing: "Enter a name" }} />
                </Field>
                <FieldRow>
                  <Field name="country">
                    <FieldLabel optional>Country</FieldLabel>
                    <Combobox
                      items={countries}
                      defaultValue={defaultCountry}
                      placeholder="Start typing"
                    />
                    <FieldError />
                  </Field>
                  <Field name="age">
                    <FieldLabel optional>Age</FieldLabel>
                    <FieldInput type="number" min={1} max={120} defaultValue={profile.age ?? ""} />
                    <FieldError
                      messages={{
                        rangeUnderflow: "Enter a real age",
                        rangeOverflow: "Enter a real age",
                      }}
                    />
                  </Field>
                  <Field name="gender">
                    <FieldLabel optional>Gender</FieldLabel>
                    <GenderSelect
                      options={GENDER_OPTIONS}
                      defaultValue={normalizeGender(profile.gender)}
                      ariaLabel="Gender"
                    />
                    <FieldError />
                  </Field>
                </FieldRow>
                <Field name="niches">
                  <FieldLabel optional>Niches</FieldLabel>
                  <FieldInput
                    defaultValue={profile.niches.join(", ")}
                    placeholder="Tech, Study, Lifestyle"
                  />
                  <FieldError />
                </Field>
              </section>
            </Form>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={pending} aria-busy={pending || undefined}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {pending ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
