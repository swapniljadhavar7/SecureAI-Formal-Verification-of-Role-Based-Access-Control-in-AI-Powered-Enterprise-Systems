"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SortOption = { value: string; label: string };

/**
 * Sort lives in the URL (?sort=views-desc) rather than component state, so a
 * sorted view survives a refresh and can be linked to -- and so the server
 * component doing the query is the one that applies it, not a client-side
 * reshuffle of whatever page of rows happened to load.
 */
export function SortSelect({
  options,
  defaultValue,
  paramName = "sort",
}: {
  options: SortOption[];
  defaultValue: string;
  paramName?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get(paramName) ?? defaultValue;

  function onChange(value: string | null) {
    const next = new URLSearchParams(searchParams.toString());
    if (!value || value === defaultValue) {
      next.delete(paramName);
    } else {
      next.set(paramName, value);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <Select
      items={Object.fromEntries(options.map((o) => [o.value, o.label]))}
      value={current}
      onValueChange={onChange}
    >
      <SelectTrigger size="sm" className="w-auto min-w-40 gap-2">
        <ArrowUpDown className="size-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

