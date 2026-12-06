"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { updateLinkedAccount } from "@/actions/accounts";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Field, FieldError, FieldInput, FieldLabel } from "@/components/ui/field";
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

export function EditAccountDialog({
  accountId,
  handle,
  profileUrl,
}: {
  accountId: string;
  handle: string;
  profileUrl: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const formId = `edit-account-${accountId}`;

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await updateLinkedAccount(accountId, {
        handle: String(data.get("handle") ?? ""),
        profileUrl: String(data.get("profileUrl") ?? ""),
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Account updated");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Edit
          </Button>
        }
      />
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit linked account</DialogTitle>
          <DialogDescription>
            Fix a mistyped handle or an out-of-date profile link.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {/* Remounts with each open, so a cancelled edit doesn't linger. */}
          {open && (
            <Form id={formId} onSubmit={save} className="gap-4">
              <Field name="handle">
                <FieldLabel>Handle</FieldLabel>
                <FieldInput
                  defaultValue={handle}
                  required
                  maxLength={100}
                  autoComplete="off"
                  spellCheck={false}
                />
                <FieldError messages={{ valueMissing: "Enter the handle" }} />
              </Field>
              <Field name="profileUrl">
                <FieldLabel>Profile link</FieldLabel>
                <FieldInput type="url" defaultValue={profileUrl} required maxLength={2000} />
                <FieldError
                  messages={{
                    valueMissing: "Paste the profile link",
                    typeMismatch: "Paste the full link, starting with https://",
                  }}
                />
              </Field>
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
