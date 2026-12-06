-- Inventory is counted from PlannedVideo rows at stage APPROVED now, so
-- this counter is duplicate state. Every path that touched it had to
-- remember to, and the ones that forgot were the drift: re-assigning a
-- post, pausing a brand, undoing an approval.
--
-- The counts are deliberately not migrated. There are no video rows
-- behind them, so there is nothing to migrate them into -- inventory
-- restarts at zero and rebuilds as formats are scripted and approved.

-- AlterTable
ALTER TABLE "Deal" DROP COLUMN "batchRemaining";

