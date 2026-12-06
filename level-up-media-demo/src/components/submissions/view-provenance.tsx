import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS } from "@/lib/platform";
import { formatRelative } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Platform } from "@/generated/prisma/client";

/**
 * Where a view count came from and when. The product's whole claim is that
 * views are read from the platform rather than typed in -- this is that
 * claim made visible at the one moment it matters, next to the number.
 */
export function ViewProvenance({
  platform,
  polledAt,
  className,
}: {
  platform: Platform;
  polledAt: Date | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap",
        className
      )}
      title={
        polledAt
          ? `Read from ${PLATFORM_LABELS[platform]} at ${polledAt.toLocaleString()}`
          : `Not yet read from ${PLATFORM_LABELS[platform]}`
      }
    >
      <PlatformIcon platform={platform} className="size-3" />
      {polledAt ? `polled ${formatRelative(polledAt)}` : "awaiting first poll"}
    </span>
  );
}
