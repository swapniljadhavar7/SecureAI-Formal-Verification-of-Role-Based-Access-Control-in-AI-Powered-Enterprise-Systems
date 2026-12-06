import { SubmissionsReviewView } from "@/components/review/submissions-view";

export const dynamic = "force-dynamic";

export default async function CampaignSubmissionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SubmissionsReviewView campaignId={id} />;
}
