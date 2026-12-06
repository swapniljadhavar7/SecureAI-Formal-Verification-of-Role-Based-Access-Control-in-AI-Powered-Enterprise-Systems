"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * One group of related fields on a long form, as its own card with a
 * heading the side nav can jump to. Sections keep a 35-field form readable
 * without turning it into a wizard: an admin editing a campaign wants to
 * land on "Pay" and leave, not click Next four times.
 */
function FormSection({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "flex scroll-mt-24 flex-col gap-4 rounded-xl bg-card p-6 text-card-foreground shadow-card ring-1 ring-foreground/10",
        className
      )}
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-h5">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/** Two fields side by side on wide screens, stacked on a phone. */
function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]", className)}>
      {children}
    </div>
  )
}

/**
 * The jump list beside a sectioned form. The current section is the one
 * nearest the top of the viewport; a section with a server error gets a
 * red dot so the problem is findable without scrolling the whole form.
 */
function FormSectionNav({
  sections,
  errored = [],
  className,
}: {
  sections: { id: string; label: string }[]
  errored?: string[]
  className?: string
}) {
  const [active, setActive] = useState(sections[0]?.id ?? "")

  useEffect(() => {
    const targets = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null)
    if (targets.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        // Of the sections currently on screen, the one highest up wins.
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: 0 }
    )
    targets.forEach((t) => observer.observe(t))
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label="Form sections" className={cn("flex flex-col gap-1", className)}>
      {sections.map((s) => {
        const current = s.id === active
        const hasError = errored.includes(s.id)
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={current ? "location" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors",
              current
                ? "bg-brand-100 font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span className="min-w-0 flex-1 truncate">{s.label}</span>
            {hasError && (
              <span
                className="size-1.5 shrink-0 rounded-full bg-destructive"
                aria-label="Has errors"
              />
            )}
          </a>
        )
      })}
    </nav>
  )
}

export { FormSection, FormSectionNav, FieldRow }
