"use client"

import * as React from "react"
import { Field as FieldPrimitive } from "@base-ui/react/field"
import { AlertCircle, Check } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * The one way a form field is built: label above, control, helper text
 * under it, and the error in the same slot as the helper -- so nothing
 * jumps when a field turns invalid. Validation runs when focus leaves the
 * field (the moment the person is done with it), and an invalid field
 * re-checks on every keystroke after that so the error clears as soon as
 * it's fixed. Server-side errors arrive through <Form errors> keyed by
 * field name and show in the same place.
 */
function Field({
  className,
  validationMode = "onBlur",
  ...props
}: FieldPrimitive.Root.Props) {
  return (
    <FieldPrimitive.Root
      data-slot="field"
      validationMode={validationMode}
      className={cn("group/field flex min-w-0 flex-col gap-2", className)}
      {...props}
    />
  )
}

function FieldLabel({
  className,
  optional,
  children,
  ...props
}: FieldPrimitive.Label.Props & { optional?: boolean }) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-disabled/field:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      {optional && (
        <span className="text-xs font-normal text-muted-foreground">Optional</span>
      )}
    </FieldPrimitive.Label>
  )
}

/** Helper text: what goes here and why, for anything that isn't obvious from the label. Hidden while the field shows an error. */
function FieldDescription({
  className,
  ...props
}: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={cn(
        "text-xs text-muted-foreground group-data-invalid/field:hidden",
        className
      )}
      {...props}
    />
  )
}

type ValidityKey =
  | "badInput"
  | "customError"
  | "patternMismatch"
  | "rangeOverflow"
  | "rangeUnderflow"
  | "stepMismatch"
  | "tooLong"
  | "tooShort"
  | "typeMismatch"
  | "valueMissing"

/**
 * The field's error, whichever kind it is: a native constraint failing, a
 * string from `validate`, or a server error for this field name. Native
 * failures read as the browser's generic wording unless `messages` gives
 * a better one per state ("Enter your name" over "Please fill out this
 * field."). Only ever one message, in the helper text's slot.
 */
function FieldError({
  messages,
  className,
  ...props
}: Omit<FieldPrimitive.Error.Props, "match" | "children"> & {
  messages?: Partial<Record<ValidityKey, React.ReactNode>>
}) {
  return (
    <FieldPrimitive.Validity>
      {(data) => {
        if (data.validity.valid !== false) return null
        const key = messages
          ? (Object.keys(messages) as ValidityKey[]).find((k) => data.validity[k])
          : undefined
        return (
          <div className="flex animate-in items-start gap-1.5 text-xs text-destructive duration-quick ease-out-quart fade-in-0 slide-in-from-top-1">
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
            <FieldPrimitive.Error
              match
              data-slot="field-error"
              className={cn("min-w-0", className)}
              {...(key !== undefined ? { children: messages![key] } : {})}
              {...props}
            />
          </div>
        )
      }}
    </FieldPrimitive.Validity>
  )
}

/**
 * A text input inside a Field. The check appears once the field has been
 * validated and passed with something in it, so a person filling in a long
 * form sees each field settle as they go.
 */
function FieldInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative">
      <Input
        className={cn("group-data-valid/field:group-data-filled/field:pr-8", className)}
        {...props}
      />
      <Check
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-success opacity-0 transition-opacity group-data-valid/field:group-data-filled/field:opacity-100"
      />
    </div>
  )
}

/** A textarea that takes part in Field validation like the input does. */
function FieldTextarea({
  className,
  ...props
}: Omit<FieldPrimitive.Control.Props, "render"> & React.ComponentProps<"textarea">) {
  return (
    <FieldPrimitive.Control
      render={<textarea />}
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full rounded-[var(--radius-control)] border border-input bg-input/30 px-3 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/80 disabled:opacity-50 aria-invalid:border-destructive/50 aria-invalid:ring-3 aria-invalid:ring-destructive/40 md:text-sm",
        className
      )}
      {...(props as FieldPrimitive.Control.Props)}
    />
  )
}

export { Field, FieldLabel, FieldDescription, FieldError, FieldInput, FieldTextarea }
