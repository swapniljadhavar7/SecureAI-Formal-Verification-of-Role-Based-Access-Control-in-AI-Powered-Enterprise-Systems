"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AtSign,
  FileText,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Search,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { searchAdmin, type SearchHit } from "@/actions/search";
import { cn } from "@/lib/utils";

type Command = {
  id: string;
  group: "Pages" | "Campaigns" | "Creators";
  title: string;
  subtitle?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

const PAGES: Command[] = [
  {
    id: "p-overview",
    group: "Pages",
    title: "Overview",
    subtitle: "what is waiting",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    id: "p-submissions",
    group: "Pages",
    title: "Submissions",
    subtitle: "review queue",
    href: "/admin/submissions",
    icon: FileText,
  },
  {
    id: "p-campaigns",
    group: "Pages",
    title: "Campaigns",
    href: "/admin/campaigns",
    icon: Megaphone,
  },
  { id: "p-creators", group: "Pages", title: "Creators", href: "/admin/creators", icon: Users },
  {
    id: "p-leaderboard",
    group: "Pages",
    title: "Leaderboard",
    href: "/admin/leaderboard",
    icon: Trophy,
  },
  {
    id: "p-accounts",
    group: "Pages",
    title: "Accounts",
    subtitle: "verify handles",
    href: "/admin/accounts",
    icon: AtSign,
  },
  { id: "p-logs", group: "Pages", title: "Activity log", href: "/admin/logs", icon: ScrollText },
];

const OPEN_EVENT = "vm:open-command-palette";

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border bg-muted px-1 font-sans text-[11px] text-muted-foreground">
      {children}
    </kbd>
  );
}

/**
 * Cmd/Ctrl+K for admins: jump to any page, or find a creator or campaign
 * by name. Pages filter locally as you type; records come from the server
 * after a short pause. Arrow keys move, Enter opens, Escape closes -- the
 * hints in the footer say so.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [pending, startTransition] = useTransition();
  // Only read when open, and the closed render is null on both sides, so a
  // server/client difference here can't show up as a hydration mismatch.
  const [mac] = useState(
    () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Closing resets the search, so the next open starts clean.
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setHits([]);
    setActive(0);
  }, []);

  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (openRef.current) close();
        else setOpen(true);
      }
      if (e.key === "Escape") close();
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, [close]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Server search, debounced. Short queries show no records rather than
  // clearing state here.
  useEffect(() => {
    if (query.trim().length < 2) return;
    const handle = setTimeout(() => {
      startTransition(async () => {
        const result = await searchAdmin(query);
        if (result.error === undefined) setHits(result.data);
      });
    }, 180);
    return () => clearTimeout(handle);
  }, [query, startTransition]);

  const q = query.trim().toLowerCase();
  const visibleHits = q.length < 2 ? [] : hits;
  const pages = q
    ? PAGES.filter((p) => `${p.title} ${p.subtitle ?? ""}`.toLowerCase().includes(q))
    : PAGES;
  const records: Command[] = visibleHits.map((h) => ({
    id: `${h.kind}-${h.id}`,
    group: h.kind === "campaign" ? "Campaigns" : "Creators",
    title: h.title,
    subtitle: h.subtitle,
    href: h.href,
    icon: h.kind === "campaign" ? Megaphone : User,
  }));
  const commands = [...records, ...pages];
  const groups = (["Campaigns", "Creators", "Pages"] as const)
    .map((g) => ({ name: g, items: commands.filter((c) => c.group === g) }))
    .filter((g) => g.items.length > 0);
  const activeIndex = Math.min(active, Math.max(0, commands.length - 1));

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function go(command: Command) {
    close();
    router.push(command.href);
  }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, commands.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = commands[activeIndex];
      if (target) go(target);
    }
  }

  if (!open) return null;

  let flat = -1;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="flex w-full max-w-xl animate-in flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-modal ring-1 ring-foreground/10 duration-medium ease-out-quart fade-in-0 zoom-in-95 slide-in-from-top-2"
      >
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Jump to a page, or find a creator or campaign..."
            aria-label="Search"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {pending && <span className="text-xs text-muted-foreground">searching</span>}
        </div>

        <ul ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {groups.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              Nothing matches &ldquo;{query}&rdquo;.
            </li>
          )}
          {groups.map((g) => (
            <li key={g.name} className="mb-2 last:mb-0">
              <p className="text-overline px-3 pt-2 pb-1 text-muted-foreground">{g.name}</p>
              <ul>
                {g.items.map((c) => {
                  flat += 1;
                  const index = flat;
                  const Icon = c.icon;
                  const selected = index === activeIndex;
                  return (
                    <li
                      key={c.id}
                      role="option"
                      aria-selected={selected}
                      data-index={index}
                      onMouseEnter={() => setActive(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(c)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm",
                        selected ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate font-medium">{c.title}</span>
                      {c.subtitle && (
                        <span className="truncate text-xs text-muted-foreground">{c.subtitle}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Kbd>&uarr;</Kbd>
            <Kbd>&darr;</Kbd> navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>&crarr;</Kbd> open
          </span>
          <span className="flex items-center gap-1">
            <Kbd>esc</Kbd> close
          </span>
          <span className="ml-auto flex items-center gap-1">
            <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd>
            <Kbd>K</Kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}

/** The sidebar affordance: a search-shaped button that opens the palette and shows the shortcut. */
export function CommandPaletteButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border bg-background px-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      title="Search (Ctrl/Cmd + K)"
    >
      <Search className="size-4 shrink-0" />
      <span className="flex-1 text-left">Search</span>
      <Kbd>
        <span>{"⌘"}K</span>
      </Kbd>
    </button>
  );
}
