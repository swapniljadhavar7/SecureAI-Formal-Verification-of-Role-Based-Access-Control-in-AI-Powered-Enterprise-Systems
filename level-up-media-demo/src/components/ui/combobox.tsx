"use client"

import * as React from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { Check, ChevronDown, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type ComboboxOption = { value: string; label: string }

const popupClassName =
  "z-50 max-h-[min(var(--available-height),20rem)] w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-y-auto overscroll-contain border border-border bg-popover p-1 text-popover-foreground shadow-dropdown outline-hidden duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"

const itemClassName =
  "relative flex w-full cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"

/**
 * Matches that start with what was typed come first, then the rest that
 * contain it: "ind" should offer India before British Indian Ocean
 * Territory.
 */
function rank(items: ComboboxOption[], query: string): ComboboxOption[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  const starts: ComboboxOption[] = []
  const contains: ComboboxOption[] = []
  for (const item of items) {
    const label = item.label.toLowerCase()
    if (label.startsWith(q)) starts.push(item)
    else if (label.includes(q)) contains.push(item)
  }
  return [...starts, ...contains]
}

function ComboboxList({ emptyLabel }: { emptyLabel: string }) {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner sideOffset={4} className="isolate z-50 outline-none">
        <ComboboxPrimitive.Popup className={popupClassName}>
          {/* Empty renders even with matches, so the padding lives on the inner element. */}
          <ComboboxPrimitive.Empty>
            <div className="px-2 py-3 text-sm text-muted-foreground">{emptyLabel}</div>
          </ComboboxPrimitive.Empty>
          <ComboboxPrimitive.List>
            {(item: ComboboxOption) => (
              <ComboboxPrimitive.Item key={item.value} value={item} className={itemClassName}>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <ComboboxPrimitive.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                  <Check className="size-4" />
                </ComboboxPrimitive.ItemIndicator>
              </ComboboxPrimitive.Item>
            )}
          </ComboboxPrimitive.List>
        </ComboboxPrimitive.Popup>
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  )
}

/**
 * A select you can type into -- for any list too long to scan, like the
 * ~250 countries. Typing filters, arrows move, Enter picks, and the value
 * submitted is the option's `value`, never free text: what's chosen is
 * always something the rest of the app can place.
 */
function Combobox({
  items,
  name,
  id,
  defaultValue = null,
  placeholder = "Type to search",
  emptyLabel = "No matches",
  required,
  disabled,
  className,
  onValueChange,
}: {
  items: ComboboxOption[]
  name?: string
  id?: string
  defaultValue?: string | null
  placeholder?: string
  emptyLabel?: string
  required?: boolean
  disabled?: boolean
  className?: string
  onValueChange?: (value: string | null) => void
}) {
  const initial = React.useMemo(
    () => items.find((i) => i.value === defaultValue) ?? null,
    [items, defaultValue]
  )
  const [query, setQuery] = React.useState("")
  const [selectedLabel, setSelectedLabel] = React.useState(initial?.label ?? "")
  // Reopening with a choice already made shows the whole list, not just the
  // one item that matches its own label.
  const filtered = React.useMemo(
    () => rank(items, query === selectedLabel ? "" : query),
    [items, query, selectedLabel]
  )
  return (
    <ComboboxPrimitive.Root
      items={items}
      filteredItems={filtered}
      onInputValueChange={setQuery}
      name={name}
      defaultValue={initial}
      required={required}
      disabled={disabled}
      onValueChange={(value) => {
        const option = value as ComboboxOption | null
        setSelectedLabel(option?.label ?? "")
        onValueChange?.(option?.value ?? null)
      }}
    >
      <ComboboxPrimitive.InputGroup
        className={cn(
          "relative flex h-11 w-full min-w-0 items-center rounded-[var(--radius-control)] border border-input bg-input/30 text-base transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20 has-disabled:cursor-not-allowed has-disabled:opacity-50 md:text-sm",
          className
        )}
      >
        <ComboboxPrimitive.Input
          id={id}
          placeholder={placeholder}
          className="h-full w-full min-w-0 bg-transparent py-1 pr-14 pl-2.5 outline-none placeholder:text-muted-foreground"
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-1 text-muted-foreground">
          <ComboboxPrimitive.Clear
            aria-label="Clear"
            className="flex size-6 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </ComboboxPrimitive.Clear>
          <ComboboxPrimitive.Trigger
            aria-label="Open list"
            className="flex size-6 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronDown className="size-4" />
          </ComboboxPrimitive.Trigger>
        </div>
      </ComboboxPrimitive.InputGroup>
      <ComboboxList emptyLabel={emptyLabel} />
    </ComboboxPrimitive.Root>
  )
}

/**
 * The multi-pick version: chosen options become chips inside the box, and
 * the form receives them comma-joined in one hidden input under `name`,
 * which is how every list field on the campaign form already arrives.
 */
function MultiCombobox({
  items,
  name,
  id,
  defaultValue = [],
  placeholder = "Type to search",
  emptyLabel = "No matches",
  className,
}: {
  items: ComboboxOption[]
  name: string
  id?: string
  defaultValue?: string[]
  placeholder?: string
  emptyLabel?: string
  className?: string
}) {
  const [value, setValue] = React.useState<ComboboxOption[]>(() =>
    defaultValue
      .map((v) => items.find((i) => i.value === v) ?? { value: v, label: v })
      .filter((o) => o.value !== "")
  )
  const [query, setQuery] = React.useState("")
  const filtered = React.useMemo(() => rank(items, query), [items, query])
  return (
    <ComboboxPrimitive.Root
      items={items}
      filteredItems={filtered}
      onInputValueChange={setQuery}
      multiple
      value={value}
      onValueChange={(next) => setValue(next as ComboboxOption[])}
    >
      <input type="hidden" name={name} value={value.map((v) => v.value).join(", ")} />
      <ComboboxPrimitive.InputGroup
        className={cn(
          "relative flex min-h-11 w-full min-w-0 cursor-text flex-wrap items-center gap-1 rounded-[var(--radius-control)] border border-input bg-input/30 px-1.5 py-1 text-base transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:text-sm",
          className
        )}
      >
        <ComboboxPrimitive.Chips className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          <ComboboxPrimitive.Value>
            {(selected: ComboboxOption[]) => (
              <>
                {selected.map((option) => (
                  <ComboboxPrimitive.Chip
                    key={option.value}
                    aria-label={option.label}
                    className="flex h-6 cursor-default items-center gap-1 border border-steel-300 bg-lum-raised py-0 pr-0.5 pl-2 text-xs font-medium text-foreground outline-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring"
                  >
                    {option.label}
                    <ComboboxPrimitive.ChipRemove
                      aria-label={`Remove ${option.label}`}
                      className="flex size-5 items-center justify-center rounded transition-colors hover:bg-brand-200"
                    >
                      <X className="size-3" />
                    </ComboboxPrimitive.ChipRemove>
                  </ComboboxPrimitive.Chip>
                ))}
                <ComboboxPrimitive.Input
                  id={id}
                  placeholder={selected.length > 0 ? "" : placeholder}
                  className="h-6 min-w-24 flex-1 bg-transparent px-1 outline-none placeholder:text-muted-foreground"
                />
              </>
            )}
          </ComboboxPrimitive.Value>
        </ComboboxPrimitive.Chips>
        <ComboboxPrimitive.Trigger
          aria-label="Open list"
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronDown className="size-4" />
        </ComboboxPrimitive.Trigger>
      </ComboboxPrimitive.InputGroup>
      <ComboboxList emptyLabel={emptyLabel} />
    </ComboboxPrimitive.Root>
  )
}

export { Combobox, MultiCombobox }
