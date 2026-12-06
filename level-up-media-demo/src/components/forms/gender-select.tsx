"use client";

import { useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Gender as a choice from a list, never free text (see lib/gender.ts). Put
 * it inside a <Field name="…">: the field gives it its name and it submits
 * like any input. With `anyLabel`, an empty choice is offered under that
 * label ("Any" on a campaign) and submits as blank.
 */
export function GenderSelect({
  options,
  defaultValue,
  anyLabel,
  placeholder = "Choose…",
  ariaLabel,
}: {
  options: readonly string[];
  /** Already normalised; null for nothing chosen yet. */
  defaultValue: string | null;
  anyLabel?: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [value, setValue] = useState<string | null>(defaultValue ?? (anyLabel ? "" : null));
  const wrapper = useRef<HTMLDivElement>(null);
  const items: Record<string, string> = {
    ...(anyLabel ? { "": anyLabel } : {}),
    ...Object.fromEntries(options.map((o) => [o, o])),
  };

  return (
    // The list opens outside the form, so a pick there never reaches the
    // form's own listeners (Settings' unsaved-changes bar). Say so from inside.
    <div ref={wrapper} className="contents">
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          setValue(next ?? null);
          requestAnimationFrame(() =>
            wrapper.current?.dispatchEvent(new Event("change", { bubbles: true })),
          );
        }}
      >
        <SelectTrigger className="w-full" aria-label={ariaLabel}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([v, label]) => (
            <SelectItem key={v || "any"} value={v}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
