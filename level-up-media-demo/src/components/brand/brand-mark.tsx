import { cn } from "@/lib/utils";

/** The official Level Up logo: navy chevrons in a steel-blue ring on a pale
 * round badge, transparent outside the circle. */
const LOGO_SRC = "/level-up-media-badge.png";

/**
 * The monogram: the Level Up logo, as a round badge.
 *
 * The badge carries its own pale ground, which is what keeps the navy
 * chevrons readable on the app's navy theme. The favicon and app icons in
 * src/app are cut from the same picture, so the tab, the home screen and the
 * app all show one logo.
 */
export function BrandMonogram({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- fixed local asset; next/image's overhead buys nothing here */}
      <img src={LOGO_SRC} alt="" className="size-full object-contain" />
    </span>
  );
}

/**
 * Wordmark with the monogram beside it, set in the display face so the
 * name reads as the same voice as every heading in the product.
 */
export function BrandWordmark({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const monogram = { sm: "size-7", md: "size-8", lg: "size-11" }[size];
  const text = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-2xl",
  }[size];
  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap", className)}>
      <BrandMonogram className={monogram} />
      <span className={cn("font-display font-semibold tracking-tight", text)}>
        Level Up<span className="text-muted-foreground"> Media</span>
      </span>
    </span>
  );
}

export const BRAND_NAME = "Level Up Media";
