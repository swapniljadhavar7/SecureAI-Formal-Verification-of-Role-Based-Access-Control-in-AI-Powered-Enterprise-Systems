import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

/**
 * Demo seed: exactly two accounts, one per role, and one campaign the
 * creator is already on.
 *
 *   ADMIN    admin@example.com    / Admin123!    -> /admin
 *   CREATOR  creator@example.com  / Creator123!  -> /creator
 *
 * Both accounts are marked as onboarded and as having finished the product
 * tour, so signing in lands straight on the dashboard. Override any account
 * value with the DEMO_* environment variables.
 *
 * The campaign ("Demo Brand", $2 per 1,000 views, TikTok) has the creator
 * approved on it and a verified TikTok account linked, so the demo can start
 * at "the creator submits a video".
 *
 * Running the seed again resets the accounts, the campaign, the approval and
 * the linked account to these values. It leaves submissions and earnings
 * alone.
 */
const DEMO_USERS = [
  {
    role: "ADMIN" as const,
    email: process.env.DEMO_ADMIN_EMAIL ?? "admin@example.com",
    displayName: process.env.DEMO_ADMIN_NAME ?? "Demo Admin",
    password: process.env.DEMO_ADMIN_PASSWORD ?? "Admin123!",
  },
  {
    role: "CREATOR" as const,
    email: process.env.DEMO_CREATOR_EMAIL ?? "creator@example.com",
    displayName: process.env.DEMO_CREATOR_NAME ?? "Demo Creator",
    password: process.env.DEMO_CREATOR_PASSWORD ?? "Creator123!",
  },
];

const DEMO_CAMPAIGN_ID = "demo-campaign";
const DEMO_ACCOUNT_ID = "demo-linked-account";
const DEMO_HANDLE = "democreator";

async function main() {
  const now = new Date();
  const ids: Record<"ADMIN" | "CREATOR", string> = { ADMIN: "", CREATOR: "" };
  for (const u of DEMO_USERS) {
    const email = u.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(u.password, 12);
    const fields = {
      displayName: u.displayName,
      passwordHash,
      role: u.role,
      onboardedAt: now,
      tourCompletedAt: now,
      suspendedAt: null,
    };
    const user = await prisma.user.upsert({
      where: { email },
      update: fields,
      create: { email, ...fields },
    });
    ids[u.role] = user.id;
    console.log(`${u.role.padEnd(7)} ready: ${user.email}`);
  }

  await seedCampaign(ids.ADMIN, ids.CREATOR, now);
}

/** The campaign, the creator's approval on it, and their verified account. */
async function seedCampaign(adminId: string, creatorId: string, now: Date) {
  const campaign = {
    brandName: "Demo Brand",
    description:
      "Post short videos featuring Demo Brand on TikTok. Paid $2 for every 1,000 views, " +
      "counted once a video reaches 1,000 views.",
    websiteUrl: "https://example.com",
    status: "ACTIVE" as const,
    payModel: "CPM_LINEAR" as const,
    cpmCents: 200,
    budgetCents: 100_000,
    minViewsThreshold: 1000,
    requiredPlatforms: ["TIKTOK" as const],
    requiredTier: null,
    reviewMode: "POSTED" as const,
  };
  await prisma.campaign.upsert({
    where: { id: DEMO_CAMPAIGN_ID },
    update: campaign,
    create: { id: DEMO_CAMPAIGN_ID, ...campaign },
  });

  // Approved, with the "you're in" screen already seen so it doesn't
  // interrupt the demo. No offer and no trial: the campaign's own rate pays.
  const enrollment = {
    status: "APPROVED" as const,
    decidedAt: now,
    decidedByUserId: adminId,
    celebratedAt: now,
    offerId: null,
    trialState: "NONE" as const,
  };
  await prisma.campaignEnrollment.upsert({
    where: { campaignId_userId: { campaignId: DEMO_CAMPAIGN_ID, userId: creatorId } },
    update: enrollment,
    create: { campaignId: DEMO_CAMPAIGN_ID, userId: creatorId, ...enrollment },
  });

  // Only one active account is allowed per handle and per campaign, user and
  // platform (partial unique indexes), so retire any other one first: one
  // linked by hand during an earlier demo would otherwise block the upsert.
  await prisma.linkedAccount.updateMany({
    where: {
      id: { not: DEMO_ACCOUNT_ID },
      removedAt: null,
      OR: [
        { platform: "TIKTOK", handle: DEMO_HANDLE },
        { campaignId: DEMO_CAMPAIGN_ID, userId: creatorId, platform: "TIKTOK" },
      ],
    },
    data: { removedAt: now },
  });
  const account = {
    userId: creatorId,
    campaignId: DEMO_CAMPAIGN_ID,
    platform: "TIKTOK" as const,
    handle: DEMO_HANDLE,
    profileUrl: `https://www.tiktok.com/@${DEMO_HANDLE}`,
    verified: true,
    removedAt: null,
  };
  await prisma.linkedAccount.upsert({
    where: { id: DEMO_ACCOUNT_ID },
    update: account,
    create: { id: DEMO_ACCOUNT_ID, ...account },
  });

  console.log(`CAMPAIGN ready: ${campaign.brandName}, creator approved, @${DEMO_HANDLE} verified`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
