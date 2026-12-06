import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * A real form POST to /signout, not next-auth's fetch-based signOut(): see
 * src/app/signout/route.ts for why a background request could leave the
 * person signed in.
 */
export function SignOutButton() {
  return (
    <form action="/signout" method="post" className="contents">
      <Button type="submit" variant="outline" className="justify-start gap-2">
        <LogOut className="size-4 shrink-0" />
        <span>Sign out</span>
      </Button>
    </form>
  );
}
