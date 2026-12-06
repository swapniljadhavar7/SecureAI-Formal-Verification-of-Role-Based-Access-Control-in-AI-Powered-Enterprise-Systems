import { cn } from "@/lib/utils"

/** A block the shape of what's coming, with the slow sheen from globals.css. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("skeleton", className)} {...props} />
}

/** A card-shaped placeholder for the campaign grids. */
function CampaignCardSkeleton() {
  return (
    <div className="border border-border">
      <Skeleton className="aspect-video w-full" />
      <div className="flex flex-col gap-3 p-3">
        <div className="flex items-center gap-3">
          <Skeleton className="size-9" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3.5 w-1/3" />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      </div>
    </div>
  )
}

/** A row-shaped placeholder for lists and tables. */
function RowSkeleton({ cells = 4 }: { cells?: number }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <Skeleton className="size-8 shrink-0" />
      {Array.from({ length: cells }, (_, i) => (
        <Skeleton key={i} className={cn("h-3.5", i === 0 ? "w-40" : i === cells - 1 ? "ml-auto w-14" : "w-20")} />
      ))}
    </div>
  )
}

/** The page's title block, so the header doesn't jump when the real one lands. */
function PageHeadingSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  )
}

export { Skeleton, CampaignCardSkeleton, RowSkeleton, PageHeadingSkeleton }
