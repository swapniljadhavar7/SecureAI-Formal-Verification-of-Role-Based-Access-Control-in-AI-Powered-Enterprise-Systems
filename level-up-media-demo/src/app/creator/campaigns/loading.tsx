import { CampaignCardSkeleton, PageHeadingSkeleton } from "@/components/ui/skeleton";

/** The campaign grid, before the campaigns: eight card-shaped blocks where the cards will be. */
export default function CampaignsLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeadingSkeleton />
      <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <CampaignCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
