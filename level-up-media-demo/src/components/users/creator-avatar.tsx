import Image from "next/image";
import { cn } from "@/lib/utils";

/** Initials stand in until someone uploads a picture -- never a blank circle. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CreatorAvatar({
  displayName,
  avatarUrl,
  className,
}: {
  displayName: string;
  avatarUrl: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-medium text-muted-foreground",
        className
      )}
    >
      {avatarUrl ? (
        <Image src={avatarUrl} alt="" fill unoptimized className="object-cover" />
      ) : (
        initials(displayName)
      )}
    </span>
  );
}
