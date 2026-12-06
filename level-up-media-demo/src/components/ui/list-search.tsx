"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MAX_SEARCH_LENGTH, SEARCH_PARAM, searchHref } from "@/lib/list-search";
import { cn } from "@/lib/utils";

/** How long typing has to pause before the list follows. */
const DEBOUNCE_MS = 300;

/**
 * The search box on a list page. It writes `?q=` into the URL and the page's
 * server component does the filtering -- see lib/list-search. The list
 * follows as you type, after a short pause; Enter applies it at once.
 * Every other parameter (sort, tabs, filters) is kept.
 */
export function ListSearch({
  placeholder,
  label,
  className,
}: {
  placeholder: string;
  /** What is being searched, for screen readers: "Search creators". */
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const applied = searchParams.get(SEARCH_PARAM) ?? "";
  const [value, setValue] = useState(applied);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Back/forward, or a "Clear filters" link, changes the URL under the box.
  const [lastApplied, setLastApplied] = useState(applied);
  if (applied !== lastApplied) {
    setLastApplied(applied);
    setValue(applied);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function apply(term: string) {
    if (timer.current) clearTimeout(timer.current);
    const href = searchHref(pathname, searchParams.toString(), term);
    router.replace(href, { scroll: false });
  }

  return (
    <form
      role="search"
      className={cn("relative w-72 max-w-full", className)}
      onSubmit={(event) => {
        event.preventDefault();
        apply(value);
      }}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        value={value}
        maxLength={MAX_SEARCH_LENGTH}
        placeholder={placeholder}
        aria-label={label}
        className="pl-9"
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(next), DEBOUNCE_MS);
        }}
      />
    </form>
  );
}
