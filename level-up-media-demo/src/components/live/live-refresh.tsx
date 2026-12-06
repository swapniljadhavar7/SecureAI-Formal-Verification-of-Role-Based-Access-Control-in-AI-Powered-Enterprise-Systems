"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const INTERVAL_MS = 5000;

type Pulse = {
  version: string;
  notification: { id: string; message: string; linkUrl: string | null } | null;
};

/**
 * Keeps the page current without anyone pressing reload. Every few seconds
 * while the tab is visible it asks /api/live whether someone else changed
 * something; when the answer moves, the server components re-render in
 * place (router.refresh keeps client state: open dialogs, half-typed
 * forms) and a new notification is read out as a toast. Nothing is polled
 * while the tab is in the background.
 */
export function LiveRefresh() {
  const router = useRouter();
  const seen = useRef<Pulse | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let timer: number | undefined;

    async function check() {
      if (inFlight.current || document.visibilityState !== "visible") return;
      inFlight.current = true;
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (!res.ok) return;
        const pulse = (await res.json()) as Pulse;
        const last = seen.current;
        seen.current = pulse;
        if (last === null || last.version === pulse.version) return;
        router.refresh();
        if (pulse.notification && pulse.notification.id !== last.notification?.id) {
          const link = pulse.notification.linkUrl;
          toast(pulse.notification.message, {
            action: link ? { label: "Open", onClick: () => router.push(link) } : undefined,
          });
        }
      } catch {
        // A missed beat is nothing; the next one will catch up.
      } finally {
        inFlight.current = false;
      }
    }

    function schedule() {
      window.clearInterval(timer);
      timer = window.setInterval(() => void check(), INTERVAL_MS);
    }
    function onVisible() {
      if (document.visibilityState === "visible") {
        void check();
        schedule();
      } else {
        window.clearInterval(timer);
      }
    }

    void check();
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router]);

  return null;
}
