"use client"

import { useState } from "react"
import { Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

/**
 * The reasons a submission gets sent back, in the order they come up. One
 * tap fills the reason the creator will read; the text stays editable for
 * the cases these don't cover.
 */
export const REJECT_REASONS = [
  "Missing a required hashtag",
  "Link in bio missing",
  "Caption doesn't meet the requirement",
  "Not this campaign's product",
  "Posted from an account that isn't linked",
  "Duplicate of another submission",
  "Doesn't meet the quality bar",
] as const

/**
 * Deny-with-reason in two clicks: open, tap a reason, and Enter or the
 * Reject button sends it. The reason is required because the creator sees
 * it -- a bare "rejected" teaches them nothing.
 */
function RejectReasonPopover({
  onConfirm,
  pending,
  size = "sm",
  triggerLabel = "Deny",
  className,
}: {
  onConfirm: (reason: string) => void
  pending: boolean
  size?: "sm" | "default"
  triggerLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [touched, setTouched] = useState(false)
  const trimmed = reason.trim()

  function confirm() {
    setTouched(true)
    if (!trimmed) return
    onConfirm(trimmed)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setReason("")
          setTouched(false)
        }
      }}
    >
      <PopoverTrigger
        render={
          <Button size={size} variant="outline" disabled={pending} className={className}>
            {triggerLabel}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 gap-4 p-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Why is it being sent back?</p>
          <p className="text-xs text-muted-foreground">The creator reads this.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common reasons">
          {REJECT_REASONS.map((r) => {
            const selected = reason === r
            return (
              <button
                key={r}
                type="button"
                aria-pressed={selected}
                onClick={() => setReason(selected ? "" : r)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected && "border-primary bg-primary text-primary-foreground hover:bg-primary"
                )}
              >
                {r}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-1">
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                confirm()
              }
            }}
            placeholder="Or write your own"
            aria-label="Reason"
            aria-invalid={touched && !trimmed ? true : undefined}
            autoFocus
          />
          {touched && !trimmed && (
            <p className="text-xs text-destructive">Pick a reason or write one.</p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <X aria-hidden /> Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={pending || !trimmed}
            onClick={confirm}
          >
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {pending ? "Sending..." : "Reject"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { RejectReasonPopover }
