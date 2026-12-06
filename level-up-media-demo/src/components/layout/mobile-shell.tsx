"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, LayoutGrid, Search } from "lucide-react";
import { BrandWordmark } from "@/components/brand/brand-mark";
import { cn } from "@/lib/utils";
import { CREATOR_TABS } from "@/components/layout/nav-config";

/**
 * The phone shell, two ways.
 *
 * Creators have four destinations that matter every day, so they get a
 * bottom bar: Home, Campaigns, Videos, Earnings. Everything else is a
 * row on Home. There is no raised primary action because there is no
 * single daily action any more -- posts are picked up automatically.
 *
 * Admins have twenty destinations across five sections and no honest way
 * to pick five. Their overview *is* the menu -- counts, recent activity,
 * then the sections as rows -- with a search bar pinned to the bottom
 * that opens the command palette. No tab bar, no drawer.
 *
 * Task screens (a form, an upload, a review) hide the bottom bar, so
 * the task's own controls have the bottom of the screen. Which screens
 * are tasks is decided here, by path, in one place.
 */

const TASK_PATHS = [
  /^\/creator\/submit$/,
  /^\/creator\/campaigns\/[^/]+\/start$/,
  /^\/admin\/campaigns\/(new|[^/]+\/edit)$/,
];
export function isTaskPath(pathname: string): boolean {
  return TASK_PATHS.some((re) => re.test(pathname));
}

/** The parent of a nested screen, for the Back control: one segment up,
 * never past the role's home. */
export function parentPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return null;
  const parent = "/" + parts.slice(0, -1).join("/");
  return parent;
}

export function MobileTopBar({
  role,
  actions,
  homeHref,
}: {
  role: "creator" | "admin";
  /** What sits on the right: the bell, and settings for a creator. */
  actions: React.ReactNode;
  homeHref: string;
}) {
  const pathname = usePathname();
  const parent = parentPath(pathname);
  // Home and the five tab roots are top-level; anything deeper shows Back.
  const topLevel =
    pathname === homeHref ||
    (role === "creator" && CREATOR_TABS.some((t) => t.href === pathname)) ||
    parent === null;

  return (
    <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b bg-background/85 px-2 backdrop-blur supports-backdrop-filter:bg-background/70 md:hidden">
      {topLevel ? (
        <Link href={homeHref} className="flex h-11 items-center px-2">
          <BrandWordmark size="md" />
        </Link>
      ) : (
        <Link
          href={parent ?? homeHref}
          className="flex h-11 min-w-11 items-center gap-0.5 rounded-lg pr-3 pl-1 text-sm font-medium"
        >
          <ChevronLeft className="size-5" aria-hidden />
          Back
        </Link>
      )}
      <div className="flex items-center">
        {actions}
        {role === "admin" && pathname !== homeHref && (
          <Link
            href={homeHref}
            aria-label="Admin home"
            className="flex size-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
          >
            <LayoutGrid className="size-5" />
          </Link>
        )}
      </div>
    </div>
  );
}

export function CreatorTabBar() {
  const pathname = usePathname();
  if (isTaskPath(pathname)) return null;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-background/75 md:hidden"
    >
      <ul className="grid h-16 grid-cols-4 items-stretch">
        {CREATOR_TABS.map((tab) => {
          const active =
            "exact" in tab && tab.exact
              ? pathname === tab.href
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          const primary = "primary" in tab && tab.primary;
          return (
            <li key={tab.href} className="flex">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  primary ? "text-foreground" : active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {primary ? (
                  <span className="-mt-5 flex size-13 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background">
                    <Icon className="size-6" />
                  </span>
                ) : (
                  <Icon className="size-5" />
                )}
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The admin's pinned search. Opens the same palette as ⌘K. */
export function AdminSearchBar() {
  const pathname = usePathname();
  if (isTaskPath(pathname)) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur supports-backdrop-filter:bg-background/75 md:hidden">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("vm:open-command-palette"))}
        className="flex h-12 w-full items-center gap-3 rounded-full bg-muted px-4 text-left text-base text-muted-foreground"
      >
        <Search className="size-5" aria-hidden />
        Search creators, campaigns, pages…
      </button>
    </div>
  );
}
