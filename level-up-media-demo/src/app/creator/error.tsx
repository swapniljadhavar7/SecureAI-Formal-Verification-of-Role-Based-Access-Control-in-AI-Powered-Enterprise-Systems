"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reportClientError } from "@/actions/errors";

export default function CreatorErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    void reportClientError({
      message: error.message,
      digest: error.digest,
      stack: error.stack,
      pathname: window.location.pathname,
    });
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-7" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">
          This page hit a snag
        </h1>
        <p className="max-w-sm text-muted-foreground">
          That&apos;s on us, not you. Try again, or jump back to your
          dashboard.
        </p>
      </div>
      <div className="flex gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/creator" />}
        >
          Back to dashboard
        </Button>
      </div>
    </div>
  );
}
