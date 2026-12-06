import Link from "next/link";
import { BarChart3, BadgeDollarSign, Pencil, Trophy, UserPlus, Users, Video } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "analytics", label: "Overview", icon: BarChart3, href: (id: string) => `/admin/campaigns/${id}` },
  { key: "creators", label: "Creators", icon: Trophy, href: (id: string) => `/admin/campaigns/${id}/creators` },
  { key: "edit", label: "Edit", icon: Pencil, href: (id: string) => `/admin/campaigns/${id}/edit` },
  { key: "pay", label: "Pay & trial", icon: BadgeDollarSign, href: (id: string) => `/admin/campaigns/${id}/pay` },
  { key: "applicants", label: "Applicants", icon: UserPlus, href: (id: string) => `/admin/campaigns/${id}/applicants` },
  { key: "accounts", label: "Accounts", icon: Users, href: (id: string) => `/admin/campaigns/${id}/accounts` },
  { key: "submissions", label: "Submissions", icon: Video, href: (id: string) => `/admin/campaigns/${id}/submissions` },
] as const;

export function CampaignAdminNav({
  campaignId,
  active,
}: {
  campaignId: string;
  active: (typeof TABS)[number]["key"];
}) {
  return (
    <nav className="flex flex-wrap gap-1 border-b">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href(campaignId)}
            className={cn(
              "flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="size-4" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
