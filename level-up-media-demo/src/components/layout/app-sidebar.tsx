"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandWordmark } from "@/components/brand/brand-mark";
import { SignOutButton } from "@/components/sign-out-button";
import { CommandPaletteButton } from "@/components/admin/command-palette";
import {
  NotificationBell,
  type NotificationItem,
} from "@/components/notifications/notification-bell";
import { cn } from "@/lib/utils";
import { NavSectionHeading } from "@/components/layout/nav-group";
import {
  ADMIN_ACTIVITY_LOG,
  ADMIN_SECTIONS,
  CREATOR_SECTIONS,
  CREATOR_SETTINGS,
  type NavItem,
} from "@/components/layout/nav-config";
import { MobileTopBar, CreatorTabBar, AdminSearchBar } from "@/components/layout/mobile-shell";

/** Whether a link is the page being read. */
function isActive(pathname: string, path: string, exact = false) {
  if (exact || path === "/creator" || path === "/admin") return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppSidebar({
  role,
  notifications,
  showAdminReturn = false,
}: {
  role: "creator" | "admin";
  notifications: NotificationItem[];
  /** An admin on the creator side: show the way back. */
  showAdminReturn?: boolean;
}) {
  const pathname = usePathname();

  const link = (item: NavItem) => {
    const active = isActive(pathname, item.href, item.exact);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        title={item.label}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-all duration-150",
          active
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <Icon className="size-4 shrink-0 transition-transform duration-150 group-hover:scale-110" />
        <span>{item.label}</span>
      </Link>
    );
  };
  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
      {role === "creator" ? (
        <>
          {showAdminReturn && (
            <Link
              href="/admin"
              className="group mb-1 flex items-center gap-3 rounded-lg border border-dashed px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="size-4 shrink-0" aria-hidden />
              Back to admin
            </Link>
          )}
          {showAdminReturn && link(ADMIN_ACTIVITY_LOG)}
          {CREATOR_SECTIONS.map((section, i) => (
            <div key={section.heading ?? `top-${i}`} className="flex flex-col gap-0.5">
              {section.heading && <NavSectionHeading>{section.heading}</NavSectionHeading>}
              {section.items.map((item) => link(item))}
            </div>
          ))}
        </>
      ) : (
        ADMIN_SECTIONS.map((section) => (
          <div key={section.heading} className="flex flex-col gap-0.5">
            <NavSectionHeading>{section.heading}</NavSectionHeading>
            {section.items.map((item) => link(item))}
          </div>
        ))
      )}
    </nav>
  );
  const footer = (
    <div className="flex shrink-0 flex-col gap-2 border-t p-2">
      {role === "admin" && <CommandPaletteButton />}
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          {role === "creator" && <NotificationBell notifications={notifications} />}
          {/* Admins have a profile and a password too. */}
          <SettingsButton />
        </span>
        {/* The theme toggle is gone with the second theme. LUM is one
            locked navy ground, and a control that cannot change anything
            is worse than no control. */}
      </div>
      <SignOutButton />
    </div>
  );

  return (
    <>
      {/* Desktop: the sidebar stands beside the page. */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-background/85 backdrop-blur supports-backdrop-filter:bg-background/70 md:flex">
        <Link href="/" className="flex h-14 shrink-0 items-center border-b px-4">
          <BrandWordmark size="md" />
        </Link>
        {nav}
        {footer}
      </aside>

      {/* Phone: a top bar, then the pattern the role needs -- see mobile-shell.tsx. */}
      <MobileTopBar
        role={role}
        homeHref={role === "admin" ? "/admin" : "/creator"}
        actions={
          <>
            {role === "creator" && <NotificationBell notifications={notifications} />}
            <SettingsButton />
          </>
        }
      />
      {role === "creator" && <CreatorTabBar />}
      {role === "admin" && <AdminSearchBar />}
    </>
  );
}

/** Settings, as an icon beside the bell -- off the daily path. */
function SettingsButton() {
  const Icon = CREATOR_SETTINGS.icon;
  return (
    <Link
      href={CREATOR_SETTINGS.href}
      aria-label={CREATOR_SETTINGS.label}
      title={CREATOR_SETTINGS.label}
      className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-9"
    >
      <Icon className="size-5 md:size-4" />
    </Link>
  );
}
