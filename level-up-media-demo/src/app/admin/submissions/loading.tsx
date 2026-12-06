import { PageHeadingSkeleton, RowSkeleton, Skeleton } from "@/components/ui/skeleton";

/** The review queue, grouped by day, as shapes -- each day a heading and a few rows. */
export default function SubmissionsLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeadingSkeleton />
      {Array.from({ length: 2 }, (_, day) => (
        <div key={day} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-7 w-24" />
          </div>
          <div className="divide-y rounded-xl bg-card shadow-card ring-1 ring-foreground/10">
            {Array.from({ length: 3 }, (_, i) => (
              <RowSkeleton key={i} cells={5} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
