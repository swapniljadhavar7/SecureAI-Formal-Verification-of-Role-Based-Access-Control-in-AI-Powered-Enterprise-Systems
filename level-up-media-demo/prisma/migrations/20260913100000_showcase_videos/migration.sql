CREATE TABLE "ShowcaseVideo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "views" INTEGER NOT NULL,
    "likes" INTEGER,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShowcaseVideo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ShowcaseVideo_userId_views_idx" ON "ShowcaseVideo"("userId", "views");

-- Cascade: a showcase is derived data, it has no meaning without its creator
-- and nothing financial depends on it.
ALTER TABLE "ShowcaseVideo" ADD CONSTRAINT "ShowcaseVideo_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
