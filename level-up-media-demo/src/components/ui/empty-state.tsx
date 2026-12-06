import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Two different moments, two different treatments.
 *
 * `first-use` (the default): nothing exists here yet. The screen's job is
 * to point at the one thing that makes something appear -- so on a phone
 * it takes the whole screen, quiet, with the action big and alone. A
 * dashboard of empty placeholder cards is what this replaces.
 *
 * `no-results`: something exists, but not for this search or filter. The
 * job is to say so plainly, name what was asked for, and hand over the
 * exit: clear the filter, widen the search. Reusing first-use copy here
 * ("nothing yet, get started!") would be telling a lie about the data.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  kind = "first-use",
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  /** First-use: what makes content appear. No-results: what to try instead. */
  description: string;
  action?: React.ReactNode;
  kind?: "first-use" | "no-results";
  className?: string;
}) {
  if (kind === "no-results") {
    const Glyph = Icon ?? SearchX;
    return (
      <div
        className={cn(
          "flex flex-col items-center gap-3 rounded-lg bg-muted/50 px-6 py-8 text-center",
          className,
        )}
      >
        <Glyph className="size-6 text-muted-foreground" aria-hidden />
        <div className="flex flex-col gap-1">
          <p className="font-medium">{title}</p>
          <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
    );
  }

  return (
    <div
      className={cn(
        // Phone: the whole screen, nothing competing. Desktop: a dashed well.
        "flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 py-10 text-center md:min-h-0 md:justify-start md:gap-3 md:rounded-lg md:border md:border-dashed",
        className,
      )}
    >
      {Icon && (
        <span className="flex size-16 items-center justify-center border border-border text-muted-foreground md:size-10 [&_svg]:[stroke-width:1.5]">
          <Icon className="size-8 md:size-5" />
        </span>
      )}
      <div className="flex flex-col gap-2 md:gap-1">
        <p className="text-h5 md:text-base md:font-medium">{title}</p>
        <p className="max-w-sm text-base text-muted-foreground md:text-sm">{description}</p>
      </div>
      {action && <div className="mt-2 w-full max-w-xs md:mt-0 md:w-auto">{action}</div>}
    </div>
  );
}

/** The usual exit from a no-results state: back to the unfiltered list. */
export function ClearFiltersAction({
  href,
  label = "Clear filters",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Button variant="outline" nativeButton={false} render={<Link href={href} />}>
      {label}
    </Button>
  );
}
