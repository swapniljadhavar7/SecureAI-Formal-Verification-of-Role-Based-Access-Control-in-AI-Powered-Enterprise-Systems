import {
  AtSign,
  FileText,
  Home,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Settings,
  Trophy,
  Users,
  Video,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Match this URL exactly rather than as a prefix -- for a section's own
   * landing page, which every page beneath it would otherwise light up. */
  exact?: boolean;
};

/**
 * The creator sidebar. Settings isn't here: it sits beside the
 * notification bell.
 */
export const CREATOR_SECTIONS: { heading: string | null; items: NavItem[] }[] = [
  {
    heading: null,
    items: [{ href: "/creator", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    heading: "Brand work",
    items: [
      { href: "/creator/campaigns", label: "Campaigns", icon: Megaphone },
      { href: "/creator/submissions", label: "Submissions", icon: FileText },
      { href: "/creator/accounts", label: "Accounts", icon: AtSign },
      { href: "/creator/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];

/**
 * The phone's bottom bar: the four places a creator goes daily.
 *
 * Defined here, in a plain module, because the Home screen reads it on
 * the server to avoid repeating a tab in its rows -- and a value
 * exported from a "use client" module arrives there as an opaque
 * reference, not the Set it looks like.
 */
export const CREATOR_TABS = [
  { href: "/creator", label: "Home", icon: Home, exact: true },
  { href: "/creator/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/creator/submissions", label: "Videos", icon: Video },
  { href: "/creator/accounts", label: "Accounts", icon: AtSign },
] as const;

/** What the bottom bar already carries. */
export const TAB_HREFS: ReadonlySet<string> = new Set(CREATOR_TABS.map((t) => t.href));

/**
 * The activity log, in the admin sidebar and also offered to an admin on the
 * creator side, under "Back to admin": it is where you go to find out who
 * did something.
 */
export const ADMIN_ACTIVITY_LOG: NavItem = {
  href: "/admin/logs",
  label: "Activity log",
  icon: ScrollText,
};

export const CREATOR_SETTINGS: NavItem = {
  href: "/creator/settings",
  label: "Settings",
  icon: Settings,
};

/** The admin sidebar, in sections. */
export const ADMIN_SECTIONS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Dashboard",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
  {
    heading: "Campaigns",
    items: [{ href: "/admin/campaigns", label: "Campaigns", icon: Megaphone }],
  },
  {
    heading: "Creators",
    items: [
      { href: "/admin/creators", label: "Creators", icon: Users },
      { href: "/admin/accounts", label: "Accounts", icon: AtSign },
      { href: "/admin/submissions", label: "Submissions", icon: FileText },
    ],
  },
  {
    heading: "Admin",
    items: [ADMIN_ACTIVITY_LOG],
  },
];
