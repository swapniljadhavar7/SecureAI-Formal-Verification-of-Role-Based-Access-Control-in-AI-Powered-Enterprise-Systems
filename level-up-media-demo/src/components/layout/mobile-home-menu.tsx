import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ADMIN_SECTIONS } from "@/components/layout/nav-config";

type Row = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
};

/**
 * On a phone, the home screen is the menu. These are the rows that the
 * sidebar carries on desktop, laid out as a tappable list -- one job,
 * one direction, 44px rows. Phone only.
 */
export function MobileMenuRows({ title, rows }: { title?: string; rows: Row[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 md:hidden">
      {title && (
        <h2 className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </h2>
      )}
      <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <li key={row.href}>
              <Link
                href={row.href}
                className="flex min-h-12 items-center gap-3 px-4 py-3 text-base transition-colors active:bg-muted"
              >
                <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex-1">{row.label}</span>
                {row.hint && <span className="text-sm text-muted-foreground">{row.hint}</span>}
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every admin section as rows -- the sidebar, flattened for a phone. */
export function AdminMobileMenu() {
  return (
    <div className="flex flex-col gap-5 md:hidden">
      {ADMIN_SECTIONS.map((section) => {
        const rows: Row[] = section.items
          .filter((item) => item.href !== "/admin")
          .map((item) => ({ href: item.href, label: item.label, icon: item.icon }));
        return <MobileMenuRows key={section.heading} title={section.heading} rows={rows} />;
      })}
    </div>
  );
}
