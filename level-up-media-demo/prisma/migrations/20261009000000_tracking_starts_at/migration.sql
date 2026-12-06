-- When an account starts counting. Null means it is still warming up.
ALTER TABLE "LinkedAccount" ADD COLUMN "trackingStartsAt" TIMESTAMP(3);

-- Every account that already exists has been tracked all along, and its
-- videos may already have been paid. Backdating them out of tracking now
-- would rewrite history, so they keep counting from when they were linked.
UPDATE "LinkedAccount" SET "trackingStartsAt" = "createdAt";
