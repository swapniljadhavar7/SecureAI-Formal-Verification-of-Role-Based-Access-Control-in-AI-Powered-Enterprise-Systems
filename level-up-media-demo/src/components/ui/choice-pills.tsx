"use client"

import { Field as FieldPrimitive } from "@base-ui/react/field"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { cn } from "@/lib/utils"

/**
 * Radio pills -- one tap, and every option stays visible instead of hiding
 * behind a dropdown the way a select would. Inside a Field it validates
 * like any other control: `required` with nothing picked shows the field's
 * error, and the chosen value submits under the Field's name. Each pill is
 * its own labelled item, so a screen reader hears the option, not the
 * question, on every one.
 */
function ChoicePills({
  options,
  defaultValue,
  required,
  className,
  ...props
}: Omit<RadioGroup.Props, "defaultValue"> & {
  options: readonly (readonly [string, string])[]
  defaultValue?: string | null
}) {
  return (
    <RadioGroup
      defaultValue={defaultValue ?? undefined}
      required={required}
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {options.map(([value, label]) => (
        <FieldPrimitive.Item key={value} className="contents">
          <FieldPrimitive.Label className="inline-flex min-h-9 cursor-pointer items-center border border-border px-3 text-[13px] font-medium text-muted-foreground transition-colors select-none has-[[data-checked]]:border-primary has-[[data-checked]]:bg-lum-raised has-[[data-checked]]:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring hover:not-has-[[data-checked]]:bg-accent hover:not-has-[[data-checked]]:text-foreground">
            <Radio.Root value={value} className="sr-only" />
            {label}
          </FieldPrimitive.Label>
        </FieldPrimitive.Item>
      ))}
    </RadioGroup>
  )
}

export { ChoicePills }
