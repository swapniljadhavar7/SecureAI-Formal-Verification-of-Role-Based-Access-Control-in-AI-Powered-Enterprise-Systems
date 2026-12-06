import { PageHeadingSkeleton, RowSkeleton, Skeleton } from "@/components/ui/skeleton";

/** The podium and the standings, as shapes, so the numbers land in place instead of pushing the page down. */
export default function LeaderboardLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeadingSkeleton />
      <div className="flex flex-col items-center gap-4 rounded-xl bg-card p-8 shadow-card ring-1 ring-foreground/10">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-xl bg-card p-6 shadow-card ring-1 ring-foreground/10">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="divide-y rounded-xl bg-card shadow-card ring-1 ring-foreground/10">
        {Array.from({ length: 6 }, (_, i) => (
          <RowSkeleton key={i} cells={3} />
        ))}
      </div>
    </div>
  );
}
