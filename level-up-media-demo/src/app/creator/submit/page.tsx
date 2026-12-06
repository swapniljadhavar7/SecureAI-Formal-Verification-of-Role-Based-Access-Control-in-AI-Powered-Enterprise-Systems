import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { SubmitContentForm } from "@/components/submissions/submit-content-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: Promise<{ campaignId?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/creator/submit");
  }
  const { campaignId } = await searchParams;

  const [enrollments, accounts] = await Promise.all([
    prisma.campaignEnrollment.findMany({
      where: {
        userId: session.user.id,
        status: "APPROVED",
        campaign: { status: "ACTIVE" },
      },
      include: { campaign: true },
    }),
    prisma.linkedAccount.findMany({
      where: { userId: session.user.id, verified: true },
    }),
  ]);

  const campaigns = enrollments.map((e) => ({
    id: e.campaign.id,
    brandName: e.campaign.brandName,
    requiredPlatforms: e.campaign.requiredPlatforms,
  }));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-h3">Submit content</h1>
        <p className="text-muted-foreground">
          Post your video, then submit its link. An admin enters the view count when approving it.
        </p>
      </div>

      {campaigns.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          You don&apos;t have any approved, active campaigns to submit to yet.{" "}
          <Link href="/creator/campaigns" className="underline underline-offset-4">
            Browse campaigns
          </Link>{" "}
          and apply first.
        </p>
      ) : accounts.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            You need a verified linked account before you can submit content.
          </p>
          <Button nativeButton={false} render={<Link href="/creator/accounts" />}>
            Manage linked accounts
          </Button>
        </div>
      ) : (
        <SubmitContentForm
          campaigns={campaigns}
          accounts={accounts}
          defaultCampaignId={campaignId}
        />
      )}
    </div>
  );
}
