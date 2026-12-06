import { Platform } from "@/generated/prisma/client";

export const PLATFORM_LABELS: Record<Platform, string> = {
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  FACEBOOK: "Facebook",
  SNAPCHAT: "Snapchat",
};

export const PLATFORM_OPTIONS = Object.entries(PLATFORM_LABELS) as [
  Platform,
  string,
][];

/** "an Instagram link", "a TikTok link" -- the article the platform's name takes. */
export function withArticle(platform: Platform): string {
  const label = PLATFORM_LABELS[platform];
  return `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;
}
