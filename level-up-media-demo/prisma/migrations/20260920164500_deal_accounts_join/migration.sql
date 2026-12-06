-- An account serves many deals and a deal is served by many accounts, so
-- the link moves off StudioAccount into its own table. The existing
-- dedicated links are carried across before the column goes, otherwise
-- every account already set up for a brand would come back unassigned.

CREATE TABLE "DealAccount" (
    "dealId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealAccount_pkey" PRIMARY KEY ("dealId","accountId")
);

CREATE INDEX "DealAccount_accountId_idx" ON "DealAccount"("accountId");

ALTER TABLE "DealAccount" ADD CONSTRAINT "DealAccount_dealId_fkey"
    FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealAccount" ADD CONSTRAINT "DealAccount_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "StudioAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "DealAccount" ("dealId", "accountId", "createdAt")
SELECT "dealId", "id", "createdAt" FROM "StudioAccount" WHERE "dealId" IS NOT NULL;

DROP INDEX IF EXISTS "StudioAccount_dealId_idx";
ALTER TABLE "StudioAccount" DROP CONSTRAINT IF EXISTS "StudioAccount_dealId_fkey";
ALTER TABLE "StudioAccount" DROP COLUMN "dealId";
