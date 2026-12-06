import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/session";
import { BrandWordmark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

/**
 * The public front page. The demo has two roles, ADMIN and CREATOR, and
 * every page past this one needs a sign-in; /dashboard sends each role to
 * its own area.
 */
export default async function Home() {
  const session = await getSession();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <BrandWordmark size="lg" />
      <p className="max-w-md text-muted-foreground text-balance">
        Creators join brand campaigns and submit the videos they post. Admins run the campaigns,
        review submissions and enter view counts, and earnings follow from each campaign&apos;s
        terms.
      </p>
      <Button nativeButton={false} render={<Link href={session?.user ? "/dashboard" : "/login"} />}>
        {session?.user ? "Open dashboard" : "Sign in"}
        <ArrowRight aria-hidden />
      </Button>
    </main>
  );
}
