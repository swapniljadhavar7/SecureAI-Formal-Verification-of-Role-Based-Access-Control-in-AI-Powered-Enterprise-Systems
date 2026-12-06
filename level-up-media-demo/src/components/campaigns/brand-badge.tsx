import Image from "next/image";
import { Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** A campaign's logo + brand name together, used anywhere a campaign is referenced in a list. */
export function BrandBadge({
  logoUrl,
  brandName,
  className,
  imageClassName = "size-6",
}: {
  logoUrl: string | null;
  brandName: string;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted",
          imageClassName
        )}
      >
        {logoUrl ? (
          <Image src={logoUrl} alt="" fill className="object-cover" unoptimized />
        ) : (
          <Building2 className="size-3 text-muted-foreground/50" />
        )}
      </span>
      <span>{brandName}</span>
    </span>
  );
}
