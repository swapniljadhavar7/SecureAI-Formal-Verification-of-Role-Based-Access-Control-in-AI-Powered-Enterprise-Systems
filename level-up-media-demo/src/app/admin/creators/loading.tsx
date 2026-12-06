import { PageHeadingSkeleton, RowSkeleton } from "@/components/ui/skeleton";

/** The creator list as rows: avatar, name, rank, figures. */
export default function CreatorsLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeadingSkeleton />
      <div className="divide-y rounded-xl bg-card shadow-card ring-1 ring-foreground/10">
        {Array.from({ length: 8 }, (_, i) => (
          <RowSkeleton key={i} cells={4} />
        ))}
      </div>
    </div>
  );
}
