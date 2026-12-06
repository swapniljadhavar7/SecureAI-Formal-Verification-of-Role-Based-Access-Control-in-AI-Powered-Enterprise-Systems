"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Everything the form would submit, as a string, files excluded (a File never compares equal). */
function snapshot(form: HTMLFormElement): string {
  const entries: string[] = []
  for (const [key, value] of new FormData(form).entries()) {
    if (typeof value === "string") entries.push(`${key}=${value}`)
    else if (value.size > 0) entries.push(`${key}=file:${value.name}:${value.size}`)
  }
  return entries.join("&")
}

/**
 * Tracks whether a form's current values differ from what it loaded with.
 * Compares the form's own serialization rather than listening per input,
 * so custom controls (selects, radio pills, comboboxes) count too -- they
 * all end up in FormData, and every interaction that could change one
 * bubbles a click, key or input event to the form.
 */
function useFormDirty(formRef: React.RefObject<HTMLFormElement | null>, resetKey: string | number = 0) {
  const [dirty, setDirty] = useState(false)
  const initial = useRef<string | null>(null)

  // Re-runs when the form is remounted (a reset), since the listeners
  // below belong to the element that was replaced. The caller's reset
  // handler is what flips `dirty` back (see markClean); this only
  // re-baselines.
  useEffect(() => {
    const form = formRef.current
    if (!form) return
    initial.current = snapshot(form)
    let handle: number | undefined
    const check = () => {
      window.clearTimeout(handle)
      // After React has re-rendered a hidden input's new value.
      handle = window.setTimeout(() => {
        if (initial.current !== null) setDirty(snapshot(form) !== initial.current)
      }, 60)
    }
    const events = ["input", "change", "click", "keyup"] as const
    events.forEach((e) => form.addEventListener(e, check))
    return () => {
      window.clearTimeout(handle)
      events.forEach((e) => form.removeEventListener(e, check))
    }
  }, [formRef, resetKey])

  // Closing the tab with edits pending gets the browser's own "leave page?" prompt.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const markClean = useCallback(() => {
    const form = formRef.current
    if (form) initial.current = snapshot(form)
    setDirty(false)
  }, [formRef])

  return { dirty, markClean }
}

/**
 * The bar that appears the moment a settings form has an edit and stays
 * until it's saved or reset -- so nobody wonders whether their change
 * stuck, and nobody navigates away from one they never saved. After a
 * save it shows "Saved" for a beat, then leaves.
 */
function UnsavedChangesBar({
  visible,
  pending,
  savedTick,
  onReset,
  formId,
  saveLabel = "Save changes",
  className,
}: {
  visible: boolean
  pending: boolean
  /** Bump after each successful save; the bar shows the confirmation and hides itself. */
  savedTick: number
  onReset: () => void
  /** The form to submit. The bar lives outside it, so a save that remounts the form doesn't take the bar's "Saved" with it. */
  formId: string
  saveLabel?: string
  className?: string
}) {
  // A new tick starts the flash during render; the timeout ends it.
  const [seenTick, setSeenTick] = useState(savedTick)
  const [showSaved, setShowSaved] = useState(false)
  if (savedTick !== seenTick) {
    setSeenTick(savedTick)
    setShowSaved(true)
  }
  useEffect(() => {
    if (!showSaved) return
    const handle = setTimeout(() => setShowSaved(false), 1800)
    return () => clearTimeout(handle)
  }, [showSaved])

  const shown = visible || showSaved
  return (
    <div
      aria-live="polite"
      className={cn(
        "pointer-events-none sticky bottom-4 z-30 flex justify-center transition-[opacity,transform] duration-200",
        shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-xl bg-popover py-2 pr-2 pl-4 text-sm text-popover-foreground shadow-modal ring-1 ring-foreground/10",
          !shown && "invisible"
        )}
      >
        {showSaved && !visible ? (
          <span className="flex items-center gap-2 py-1 pr-2 font-medium text-success">
            <Check className="size-4" aria-hidden /> Saved
          </span>
        ) : (
          <>
            <span className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-warning" aria-hidden />
              Unsaved changes
            </span>
            <span className="ml-auto flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={pending}>
                Reset
              </Button>
              <Button type="submit" form={formId} size="sm" disabled={pending} aria-busy={pending || undefined}>
                {pending && <Loader2 className="animate-spin" aria-hidden />}
                {pending ? "Saving..." : saveLabel}
              </Button>
            </span>
          </>
        )}
      </div>
    </div>
  )
}

export { useFormDirty, UnsavedChangesBar }
