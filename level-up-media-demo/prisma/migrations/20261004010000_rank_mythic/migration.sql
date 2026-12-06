-- The top rank is Mythic, not Legend. Renaming the enum value keeps every
-- RankEvent row pointing at the same rung it always did.
ALTER TYPE "CreatorRank" RENAME VALUE 'LEGEND' TO 'MYTHIC';
