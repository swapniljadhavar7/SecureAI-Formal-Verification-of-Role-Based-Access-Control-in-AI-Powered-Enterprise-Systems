-- A draft batch can point at one shared file, not only a folder.
--
-- Additive: every existing batch is a folder, which is what the default
-- says, so nothing is rewritten and no row needs backfilling.

-- CreateEnum
CREATE TYPE "DraftSource" AS ENUM ('FOLDER', 'FILE');

-- AlterTable
ALTER TABLE "DraftBatch" ADD COLUMN     "sourceKind" "DraftSource" NOT NULL DEFAULT 'FOLDER';
