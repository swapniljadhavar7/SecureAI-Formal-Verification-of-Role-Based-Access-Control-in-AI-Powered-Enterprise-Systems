"use client"

import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * The submit control's three states, told apart by more than a label:
 * disabled (something's missing) is dimmed, pending shows a spinner and
 * can't be clicked twice, and done shows a check for a beat so the person
 * knows the click landed. `disabledReason` is read out under the button
 * so a dimmed button is never a mystery.
 */
function SubmitButton({
  pending = false,
  success = false,
  pendingLabel = "Saving...",
  successLabel = "Saved",
  disabledReason,
  className,
  children,
  disabled,
  ...props
}: React.ComponentProps<typeof Button> & {
  pending?: boolean
  success?: boolean
  pendingLabel?: string
  successLabel?: string
  /** Why the button is disabled, shown as a short line beneath it. */
  disabledReason?: string | null
}) {
  const inert = disabled || pending || success
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="submit"
        aria-busy={pending || undefined}
        disabled={inert}
        className={cn(
          "relative min-w-28 transition-[background-color,color,opacity]",
          success && "bg-success text-success-foreground hover:bg-success disabled:opacity-100",
          className
        )}
        {...props}
      >
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden />
            {pendingLabel}
          </>
        ) : success ? (
          <>
            <Check aria-hidden />
            {successLabel}
          </>
        ) : (
          children
        )}
      </Button>
      {disabled && !pending && disabledReason && (
        <p className="text-xs text-muted-foreground">{disabledReason}</p>
      )}
    </div>
  )
}

export { SubmitButton }
