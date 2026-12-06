import Link from "next/link";
import Image from "next/image";
import { Building2, Megaphone, Users } from "lucide-react";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { ExampleStrip, type ExampleItem } from "@/components/campaigns/example-gallery";
import { cn } from "@/lib/utils";
import type { Platform } from "@/generated/prisma/client";

// The lift: half a step up and one shadow depth deeper, over the quick
// duration -- enough to say "this is a thing you can open", nothing more.
const CARD_CLASSNAME =
  "group relative overflow-hidden rounded-xl bg-card shadow-card ring-1 ring-foreground/5 transition-[box-shadow,transform] duration-quick ease-out-quart hover:-translate-y-0.5 hover:shadow-dropdown";

function CardBody({
  brandName,
  logoUrl,
  thumbnailUrl,
  payRateLabel,
  statusBadge,
  requiredPlatforms,
  creatorCount,
  examples,
}: {
  brandName: string;
  logoUrl: string | null;
  thumbnailUrl: string | null;
  payRateLabel: string;
  statusBadge?: React.ReactNode;
  requiredPlatforms?: Platform[];
  creatorCount?: number;
  examples?: ExampleItem[];
}) {
  return (
    <>
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted to-muted/50">
            <Megaphone className="size-8 text-muted-foreground/40" />
          </div>
        )}
      </div>

      {/* The deciding facts live in the card's own row, not overlaid on the
          image -- a pay rate in a black pill at the bottom-right of a
          thumbnail is exactly how YouTube dresses a video's duration. */}
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-center gap-3">
          <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
            {logoUrl ? (
              <Image src={logoUrl} alt="" fill className="object-cover" unoptimized />
            ) : brandName ? (
              brandName.charAt(0).toUpperCase()
            ) : (
              <Building2 className="size-4" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
              {brandName}
            </h3>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {payRateLabel}
            </span>
          </div>
          {statusBadge}
        </div>

        {(requiredPlatforms?.length || creatorCount !== undefined) && (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            {requiredPlatforms && requiredPlatforms.length > 0 ? (
              <span className="flex items-center gap-1" title="Platforms this campaign posts to">
                {requiredPlatforms.map((p) => (
                  <PlatformIcon key={p} platform={p} className="size-3.5" />
                ))}
              </span>
            ) : (
              <span>Any platform</span>
            )}
            {creatorCount !== undefined && (
              <span className="flex items-center gap-1 tabular-nums">
                <Users className="size-3" />
                {creatorCount} {creatorCount === 1 ? "creator" : "creators"}
              </span>
            )}
          </div>
        )}

        {/* What the brand wants the videos to look like, at a glance -- the stills open in the detail view. */}
        {examples && examples.length > 0 && <ExampleStrip items={examples} />}
      </div>
    </>
  );
}

/**
 * Renders as a Link (navigates directly) when `href` is given, or as a plain
 * button that calls `onClick` when it isn't -- e.g. to open a details dialog.
 * `footer`, if given, renders below as a sibling (never nested inside the
 * link/button) so it can hold its own interactive controls, like an Apply
 * button, without producing invalid nested-interactive-element markup.
 */
export function CampaignCard({
  href,
  onClick,
  brandName,
  logoUrl,
  thumbnailUrl,
  payRateLabel,
  statusBadge,
  footer,
  cornerAction,
  requiredPlatforms,
  creatorCount,
  examples,
  muted = false,
}: {
  href?: string;
  onClick?: () => void;
  brandName: string;
  logoUrl: string | null;
  thumbnailUrl: string | null;
  payRateLabel: string;
  statusBadge?: React.ReactNode;
  footer?: React.ReactNode;
  /**
   * Pinned to the card's top-right, above the link/button rather than inside
   * it, so it stays clickable without nesting interactive elements.
   */
  cornerAction?: React.ReactNode;
  /** Platform marks shown in the meta row. */
  requiredPlatforms?: Platform[];
  /** How many creators are already on it -- the marketplace "others chose this" signal. */
  creatorCount?: number;
  /** Greys the card out -- e.g. a campaign the creator's been removed from. */
  muted?: boolean;
  /** The campaign's reference videos, shown as a strip of stills. */
  examples?: ExampleItem[];
}) {
  const body = (
    <CardBody
      brandName={brandName}
      logoUrl={logoUrl}
      thumbnailUrl={thumbnailUrl}
      payRateLabel={payRateLabel}
      statusBadge={statusBadge}
      requiredPlatforms={requiredPlatforms}
      creatorCount={creatorCount}
      examples={examples}
    />
  );

  return (
    <div className={cn(CARD_CLASSNAME, muted && "opacity-60 grayscale-[70%]")}>
      {href ? (
        <Link href={href} className="block text-left">
          {body}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className="block w-full text-left">
          {body}
        </button>
      )}
      {cornerAction && (
        <div className="absolute top-2 right-2 z-10">{cornerAction}</div>
      )}
      {footer}
    </div>
  );
}
