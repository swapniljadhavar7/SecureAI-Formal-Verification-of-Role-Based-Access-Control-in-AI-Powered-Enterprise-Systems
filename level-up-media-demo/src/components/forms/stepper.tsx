"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Progress for a multi-step form: which step this is, how many there are,
 * and what's done. Steps already completed are clickable so a person can
 * go back and fix something without losing the rest.
 */
function Stepper({
  steps,
  current,
  onSelect,
  className,
}: {
  steps: string[]
  current: number
  /** Called for a step at or before the current one; later steps stay locked. */
  onSelect?: (index: number) => void
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-overline text-muted-foreground">
          Step {current + 1} of {steps.length}
        </p>
        <p className="text-sm font-medium">{steps[current]}</p>
      </div>
      <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((label, index) => {
          const done = index < current
          const active = index === current
          const reachable = index <= current && onSelect !== undefined
          return (
            <li key={label} className="flex min-w-0 flex-col gap-2">
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-colors",
                  done || active ? "bg-primary" : "bg-muted"
                )}
                aria-hidden
              />
              <button
                type="button"
                disabled={!reachable}
                onClick={() => onSelect?.(index)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex min-w-0 items-center gap-1.5 text-left text-xs transition-colors outline-none disabled:cursor-default",
                  active ? "font-medium text-foreground" : "text-muted-foreground",
                  reachable && !active && "hover:text-foreground"
                )}
              >
                {done && <Check className="size-3 shrink-0 text-success" aria-hidden />}
                <span className="truncate">{label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export { Stepper }
