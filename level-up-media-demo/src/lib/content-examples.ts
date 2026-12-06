import type { ExampleKind, Platform } from "@/generated/prisma/client";

/**
 * A campaign's reference videos, resolved from a pasted link into what the
 * card and the detail view need: which platform, a thumbnail, a title, and
 * a player URL that can sit in an iframe. YouTube and TikTok publish this
 * through oEmbed with no key; Instagram and Facebook don't, so those get
 * the platform's own embed page and a placeholder poster.
 */
export type ExampleMeta = {
  kind: ExampleKind;
  url: string;
  platform: Platform | null;
  title: string | null;
  thumbnailUrl: string | null;
  embedUrl: string | null;
};

function host(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\.|^m\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export function platformFor(url: string): Platform | null {
  const h = host(url);
  if (!h) return null;
  if (h === "youtube.com" || h === "youtu.be" || h.endsWith(".youtube.com")) return "YOUTUBE";
  if (h === "tiktok.com" || h.endsWith(".tiktok.com")) return "TIKTOK";
  if (h === "instagram.com" || h.endsWith(".instagram.com")) return "INSTAGRAM";
  if (h === "facebook.com" || h === "fb.watch" || h.endsWith(".facebook.com")) return "FACEBOOK";
  return null;
}

/** The player URL the platform lets other sites iframe, from the public post URL. */
export function embedUrlFor(url: string, platform: Platform | null): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  switch (platform) {
    case "YOUTUBE": {
      const id =
        u.hostname.replace(/^www\./, "") === "youtu.be"
          ? u.pathname.slice(1).split("/")[0]
          : u.searchParams.get("v") ?? u.pathname.match(/\/(?:shorts|embed|live)\/([^/?#]+)/)?.[1] ?? null;
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    case "TIKTOK": {
      const id = u.pathname.match(/\/video\/(\d+)/)?.[1];
      return id ? `https://www.tiktok.com/embed/v2/${id}` : null;
    }
    case "INSTAGRAM": {
      const m = u.pathname.match(/\/(p|reel|reels|tv)\/([^/?#]+)/);
      return m ? `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/embed` : null;
    }
    case "FACEBOOK":
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.toString())}&show_text=false`;
    default:
      return null;
  }
}

async function fetchJson(url: string, ms = 5000): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Turns a link into card-ready metadata. Never throws: an unreachable or
 * unsupported link still saves, with what could be worked out from the
 * URL alone, so a bad thumbnail never blocks saving a campaign.
 */
export async function resolveExampleLink(url: string): Promise<ExampleMeta> {
  const platform = platformFor(url);
  const base: ExampleMeta = { kind: "LINK", url, platform, title: null, thumbnailUrl: null, embedUrl: embedUrlFor(url, platform) };

  const oembed =
    platform === "YOUTUBE"
      ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
      : platform === "TIKTOK"
        ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
        : null;
  if (!oembed) return base;

  const data = await fetchJson(oembed);
  if (!data) return base;
  const title = typeof data.title === "string" ? data.title.slice(0, 200) : null;
  const thumbnailUrl = typeof data.thumbnail_url === "string" ? data.thumbnail_url : null;
  return { ...base, title, thumbnailUrl };
}
