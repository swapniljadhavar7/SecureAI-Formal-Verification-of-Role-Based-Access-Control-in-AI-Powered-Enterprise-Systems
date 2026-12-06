"use client";

import { useState } from "react";
import Image from "next/image";
import { ExternalLink, Film, Play, X } from "lucide-react";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { PLATFORM_LABELS } from "@/lib/platform";
import { cn } from "@/lib/utils";
import type { ExampleKind, Platform } from "@/generated/prisma/client";

export type ExampleItem = {
  kind: ExampleKind;
  url: string;
  platform: Platform | null;
  title: string | null;
  thumbnailUrl: string | null;
  embedUrl: string | null;
};

/** Shorts, TikToks, Reels and uploaded phone video are tall; a YouTube video or Facebook post is wide. */
function isPortrait(item: ExampleItem): boolean {
  if (item.kind === "UPLOAD") return true;
  if (item.platform === "YOUTUBE") return /\/shorts\//.test(item.url);
  return item.platform !== "FACEBOOK";
}

function playerSrc(item: ExampleItem): string | null {
  if (!item.embedUrl) return null;
  if (item.platform === "YOUTUBE") return `${item.embedUrl}?autoplay=1&rel=0&playsinline=1`;
  return item.embedUrl;
}

/** The still: a real thumbnail when the platform gave one, otherwise the platform's mark on a tile. */
export function ExampleThumb({
  item,
  className,
  showPlay = true,
}: {
  item: ExampleItem;
  className?: string;
  showPlay?: boolean;
}) {
  return (
    <span className={cn("relative block overflow-hidden bg-muted", className)}>
      {item.thumbnailUrl ? (
        <Image src={item.thumbnailUrl} alt="" fill unoptimized className="object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-muted-foreground">
          {item.platform ? <PlatformIcon platform={item.platform} className="size-5" /> : <Film className="size-5" />}
        </span>
      )}
      {showPlay && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-90 transition-opacity group-hover/ex:opacity-100">
          <span className="flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-card">
            <Play className="ml-0.5 size-3.5" />
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * The campaign's reference videos as a wall of stills; tapping one opens
 * it in place in the platform's own player. Nothing loads until it's asked for: a modal with six examples
 * shouldn't spin up six players.
 */
export function ExampleGallery({ items, className }: { items: ExampleItem[]; className?: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const open = openIndex === null ? null : items[openIndex];

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {open && (
        <div className="flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-card">
          <div className="flex items-center gap-2">
            {open.platform ? (
              <PlatformIcon platform={open.platform} className="size-4" />
            ) : (
              <Film className="size-4 text-muted-foreground" />
            )}
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {open.title ?? (open.platform ? `${PLATFORM_LABELS[open.platform]} example` : "Uploaded example")}
            </span>
            {open.kind === "LINK" && (
              <a
                href={open.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Open on {open.platform ? PLATFORM_LABELS[open.platform] : "site"}
                <ExternalLink className="size-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setOpenIndex(null)}
              aria-label="Close player"
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <div
            className={cn(
              "mx-auto w-full overflow-hidden rounded-lg bg-black",
              isPortrait(open) ? "max-w-xs aspect-[9/16]" : "aspect-video"
            )}
          >
            {open.kind === "UPLOAD" ? (
              <video
                src={open.url}
                poster={open.thumbnailUrl ?? undefined}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            ) : playerSrc(open) ? (
              <iframe
                src={playerSrc(open)!}
                title={open.title ?? "Example video"}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <a
                href={open.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-full w-full items-center justify-center text-sm text-background underline underline-offset-4"
              >
                Open this example in a new tab
              </a>
            )}
          </div>
        </div>
      )}

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {items.map((item, i) => (
          <li key={`${item.url}-${i}`}>
            <button
              type="button"
              onClick={() => setOpenIndex(i === openIndex ? null : i)}
              aria-pressed={i === openIndex}
              aria-label={item.title ?? `Example ${i + 1}`}
              className={cn(
                "group/ex block w-full overflow-hidden rounded-lg ring-1 ring-foreground/10 transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring",
                i === openIndex && "ring-2 ring-primary"
              )}
            >
              <ExampleThumb item={item} className="aspect-[9/16] w-full" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The compact strip for a card: the first few stills, overlapping, with the count. */
export function ExampleStrip({ items, className }: { items: ExampleItem[]; className?: string }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, 4);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex -space-x-2">
        {shown.map((item, i) => (
          <ExampleThumb
            key={`${item.url}-${i}`}
            item={item}
            showPlay={false}
            className="size-8 rounded-md ring-2 ring-card"
          />
        ))}
      </div>
      <span className="text-xs text-muted-foreground">
        {items.length} example{items.length === 1 ? "" : "s"}
      </span>
    </div>
  );
}
