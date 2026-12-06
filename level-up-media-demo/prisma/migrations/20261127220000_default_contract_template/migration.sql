-- AlterTable
ALTER TABLE "ContractTemplate" ADD COLUMN     "isDefault" BOOLEAN NOT NULL DEFAULT false;


-- An existing single template becomes the default, so a team that already
-- wrote one does not have to come back and tick a box before campaigns
-- start generating contracts. More than one and the choice is theirs.
-- Written without a scalar subquery on purpose. `id = (SELECT id ...)`
-- raises "more than one row returned by a subquery used as an expression"
-- the moment a second template exists, and SQL does not promise the count
-- guard is evaluated first. Where there is exactly one row, every row is
-- that row.
UPDATE "ContractTemplate" SET "isDefault" = true
WHERE (SELECT count(*) FROM "ContractTemplate") = 1;
