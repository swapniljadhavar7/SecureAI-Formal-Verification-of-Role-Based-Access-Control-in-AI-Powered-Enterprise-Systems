import type { Platform } from "@/generated/prisma/client";
import { PLATFORM_LABELS } from "@/lib/platform";
import { cn } from "@/lib/utils";

const PLATFORM_LOGO_SRC: Record<Platform, string> = {
  INSTAGRAM: "/instagramlogo.png",
  TIKTOK: "/tiktoklogo.png",
  YOUTUBE: "/youtubelogo.png",
  FACEBOOK: "/facebooklogo.webp",
  SNAPCHAT: "/snapchatlogo.svg",
};

/** Renders the real brand logo files dropped into /public. */
export function PlatformIcon({
  platform,
  className,
}: {
  platform: Platform;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- fixed small static asset, next/image's overhead isn't worth it here
    <img
      src={PLATFORM_LOGO_SRC[platform]}
      alt={PLATFORM_LABELS[platform]}
      className={cn("size-6 shrink-0 rounded-full object-contain", className)}
    />
  );
}
