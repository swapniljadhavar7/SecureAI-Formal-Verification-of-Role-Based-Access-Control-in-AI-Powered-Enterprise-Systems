import { ScrollText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { EmptyState, ClearFiltersAction } from "@/components/ui/empty-state";
import { LogKindFilter } from "@/components/logs/log-kind-filter";
import { LogEntry } from "@/components/logs/log-entry";
import { SortSelect } from "@/components/ui/sort-select";
import { parseSort } from "@/lib/sort";
import { ALL_KINDS } from "@/lib/activity-kinds";
import type { ActivityKind, Prisma } from "@/generated/prisma/client";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 100;

const SORT_OPTIONS = [
  { value: "createdAt-desc", label: "Newest first" },
  { value: "createdAt-asc", label: "Oldest first" },
  { value: "kind-asc", label: "By kind" },
  { value: "actorEmail-asc", label: "By person" },
];

/**
 * Everything that happened, newest first. Errors are just another kind here
 * rather than a separate page, because "what did this creator do right
 * before it broke" is answered by seeing both in one stream.
 */
export default async function AdminLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; sort?: string; q?: string }>;
}) {
  const params = await searchParams;

  const kinds = (params.kind ?? "")
    .split(",")
    .filter((k): k is ActivityKind => (ALL_KINDS as string[]).includes(k));

  const sort = parseSort(params.sort, ["createdAt", "kind", "actorEmail"] as const, {
    field: "createdAt",
    dir: "desc",
  });

  const where: Prisma.ActivityLogWhereInput = {
    ...(kinds.length > 0 ? { kind: { in: kinds } } : {}),
    ...(params.q
      ? {
          OR: [
            { message: { contains: params.q, mode: "insensitive" } },
            { action: { contains: params.q, mode: "insensitive" } },
            { actorEmail: { contains: params.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const dayAgo = new Date();
  dayAgo.setDate(dayAgo.getDate() - 1);

  const [entries, countsByKind, errorsLast24h] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: [{ [sort.field]: sort.dir }, { createdAt: "desc" }],
      take: PAGE_SIZE,
    }),
    prisma.activityLog.groupBy({
      by: ["kind"],
      _count: true,
    }),
    prisma.activityLog.count({
      where: { kind: "ERROR", createdAt: { gte: dayAgo } },
    }),
  ]);

  const counts = Object.fromEntries(countsByKind.map((row) => [row.kind, row._count])) as Partial<
    Record<ActivityKind, number>
  >;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h3">Activity log</h1>
          <p className="text-muted-foreground">
            Every action anyone took and every error the site hit, with the details behind each one.
          </p>
        </div>
        {errorsLast24h > 0 && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm">
            <span className="font-medium text-destructive">{errorsLast24h}</span>{" "}
            <span className="text-muted-foreground">
              error{errorsLast24h === 1 ? "" : "s"} in the last 24 hours
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <LogKindFilter counts={counts} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form className="flex items-center gap-2" role="search">
            <Input
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search messages, actions, people"
              aria-label="Search the log"
              className="w-72 max-w-full"
            />
            {params.kind && <input type="hidden" name="kind" value={params.kind} />}
            {params.sort && <input type="hidden" name="sort" value={params.sort} />}
          </form>
          <SortSelect options={SORT_OPTIONS} defaultValue="createdAt-desc" />
        </div>
      </div>

      {entries.length === 0 ? (
        kinds.length > 0 || params.q ? (
          <EmptyState
            kind="no-results"
            title={params.q ? `Nothing matches “${params.q}”` : "Nothing of that kind"}
            description="Try different words, or widen the kind filter to see everything."
            action={<ClearFiltersAction href="/admin/logs" />}
          />
        ) : (
          <EmptyState
            icon={ScrollText}
            title="Nothing logged yet"
            description="Every action anyone takes and every error the site hits will land here, newest first."
          />
        )
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col divide-y overflow-hidden rounded-lg border">
            {entries.map((entry) => (
              <LogEntry key={entry.id} entry={entry} />
            ))}
          </div>
          {entries.length === PAGE_SIZE && (
            <p className="py-2 text-center text-sm text-muted-foreground">
              Showing the most recent {PAGE_SIZE}. Narrow the filter or search to see older entries.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
