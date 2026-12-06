import { cn } from "@/lib/utils";
import { formatCents } from "@/lib/money";
import { cpmBand, type CpmBand } from "@/lib/campaign-performance";

/**
 * Effective CPM, coloured by how good a deal it is: under $3 green, $3 to
 * $10 amber, $10 and over red. Written as the dark values plainly -- the
 * site is one navy theme (see decisions.md).
 */
const BAND_CLASS: Record<CpmBand, string> = {
  good: "border-green-800 bg-green-950/40 text-green-300",
  ok: "border-amber-800 bg-amber-950/40 text-amber-300",
  bad: "border-red-800 bg-red-950/40 text-red-300",
};

const BAND_LABEL: Record<CpmBand, string> = {
  good: "good value",
  ok: "fair",
  bad: "expensive",
};

export function CpmBadge({ cpmCents, className }: { cpmCents: number | null; className?: string }) {
  const band = cpmBand(cpmCents);
  if (cpmCents === null || band === null) {
    return <span className={cn("text-sm text-muted-foreground", className)}>--</span>;
  }
  return (
    <span
      title={`${formatCents(cpmCents)} per 1,000 views: ${BAND_LABEL[band]}`}
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium tabular-nums",
        BAND_CLASS[band],
        className,
      )}
    >
      {formatCents(cpmCents)}
    </span>
  );
}
