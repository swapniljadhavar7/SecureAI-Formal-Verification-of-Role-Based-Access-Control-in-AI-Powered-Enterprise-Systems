import Link from "next/link";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { KIND_LABELS } from "@/lib/activity-kinds";
import type { ActivityLog, ActivityKind } from "@/generated/prisma/client";

const KIND_VARIANT: Record<ActivityKind, "secondary" | "success" | "warning" | "destructive" | "outline"> = {
  CREATOR: "secondary",
  CAMPAIGN: "secondary",
  SUBMISSION: "secondary",
  ACCOUNT: "secondary",
  PAYOUT: "success",
  MENTORSHIP: "secondary",
  ADMIN: "warning",
  SYSTEM: "outline",
  ERROR: "destructive",
};

/** Where a target type can be opened, link it -- a log line about a
 *  campaign should take you to the campaign. */
function targetHref(type: string | null, id: string | null): string | null {
  if (!type || !id) return null;
  switch (type) {
    case "User":
      return `/admin/creators/${id}`;
    case "Campaign":
      return `/admin/campaigns/${id}`;
    case "ClipGroup":
    case "Submission":
      return "/admin/submissions";
    case "LinkedAccount":
      return "/admin/accounts";
    default:
      return null;
  }
}

export function LogEntry({ entry }: { entry: ActivityLog }) {
  const isError = entry.kind === "ERROR";
  const href = targetHref(entry.targetType, entry.targetId);
  const details = entry.details as Record<string, unknown> | null;
  const hasDetails = details !== null && Object.keys(details).length > 0;

  return (
    <div
      className={`flex flex-col gap-2 p-3 ${
        isError ? "bg-destructive/5" : "hover:bg-muted/30"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            {isError && <AlertTriangle className="size-4 shrink-0 text-destructive" />}
            <Badge variant={KIND_VARIANT[entry.kind]}>{KIND_LABELS[entry.kind]}</Badge>
            <code className="text-xs text-muted-foreground">{entry.action}</code>
          </div>
          <p className={`text-sm ${isError ? "font-medium" : ""}`}>{entry.message}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{entry.actorEmail ?? "System"}</span>
            {entry.targetType && (
              <>
                <span>&middot;</span>
                {href ? (
                  <Link href={href} className="underline underline-offset-4">
                    {entry.targetType}
                  </Link>
                ) : (
                  <span>{entry.targetType}</span>
                )}
              </>
            )}
          </p>
        </div>
        <time
          dateTime={entry.createdAt.toISOString()}
          className="shrink-0 text-xs tabular-nums text-muted-foreground"
          title={entry.createdAt.toLocaleString()}
        >
          {entry.createdAt.toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </time>
      </div>

      {hasDetails && (
        <details className="group text-xs">
          <summary className="flex cursor-pointer items-center gap-1 text-muted-foreground select-none hover:text-foreground">
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
            Details
          </summary>
          <pre className="mt-2 max-h-96 overflow-auto rounded bg-muted p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all">
            {JSON.stringify(details, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
