"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/theme/theme-provider";

/**
 * Toasts follow the app theme and the app's own tokens rather than sonner's
 * rich colours: a small card that floats (dropdown depth), an icon, the
 * message, and a close button -- the same object every time.
 */
function ThemedToaster() {
  return (
    <Toaster
      // The theme is one locked navy ground and the toggle is on hold, so
      // the toast is told which side it is on rather than asking.
      theme="dark"
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          // The raised ground, not --card: a card in this theme is a
          // transparent line drawing, and a toast that floats over the
          // page has to be opaque or the page reads straight through it.
          toast:
            "!rounded-none !border !border-border !bg-popover !text-popover-foreground !shadow-dropdown !font-sans",
          title: "!text-sm !font-medium",
          description: "!text-sm !text-muted-foreground",
          success: "[&_[data-icon]]:!text-success",
          error: "[&_[data-icon]]:!text-destructive",
          closeButton: "!rounded-none !border-border !bg-popover !text-muted-foreground hover:!text-foreground",
        },
      }}
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider>
        {children}
        <ThemedToaster />
      </ThemeProvider>
    </SessionProvider>
  );
}
