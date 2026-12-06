import { ApplicantsView } from "@/components/review/applicants-view";

export const dynamic = "force-dynamic";

/** Applications land here rather than only on each creator's own page, so a
 *  campaign's waiting list can be worked through in one sitting. */
export default async function CampaignApplicantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ApplicantsView campaignId={id} />;
}
