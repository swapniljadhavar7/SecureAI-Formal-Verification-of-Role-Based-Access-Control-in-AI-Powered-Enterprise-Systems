"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Copies a value and says so: the icon becomes a check and the label reads
 * "Copied" for a moment, then returns. Inline and quiet by default so it
 * can sit beside an email, a handle or a link without competing with it.
 */
export function CopyButton({
  value,
  label = "Copy",
  className,
  showLabel = false,
}: {
  value: string;
  /** What is being copied, for the tooltip and screen readers: "Copy email". */
  label?: string;
  className?: string;
  showLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const handle = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(handle);
  }, [copied]);

  async function copy() {
    // A relative path is copied as a full link to this deployment.
    const text = value.startsWith("/") ? `${window.location.origin}${value}` : value;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard blocked (insecure context, permissions): fall back to a selectable prompt.
      window.prompt("Copy this:", text);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : label}
      title={copied ? "Copied" : label}
      aria-live="polite"
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-xs transition-colors outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        copied
          ? "text-success"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className
      )}
    >
      {/* Both glyphs live in the same box and trade places, so the copy mark
          becomes the check rather than being swapped for it. */}
      <span className="relative inline-flex size-3.5 items-center justify-center" aria-hidden>
        <Copy
          className={cn(
            "absolute size-3.5 transition-[opacity,transform] duration-quick ease-out-quart",
            copied ? "scale-50 opacity-0" : "scale-100 opacity-100"
          )}
        />
        <Check
          className={cn(
            "absolute size-3.5 transition-[opacity,transform] duration-quick ease-spring",
            copied ? "scale-100 opacity-100" : "scale-50 opacity-0"
          )}
        />
      </span>
      {(showLabel || copied) && <span>{copied ? "Copied" : label}</span>}
    </button>
  );
}
