import { createCampaign } from "@/actions/campaigns";
import { CampaignForm } from "@/components/campaigns/campaign-form";

export default function NewCampaignPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-h3">New campaign</h1>
      </div>

      <CampaignForm action={createCampaign} submitLabel="Create campaign" />
    </div>
  );
}
