"use client";

import { Suspense, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { CheckCircle2, Loader2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandWordmark } from "@/components/brand/brand-mark";
import { PlatformIcon } from "@/components/icons/platform-icons";
import { looksLikeEmail } from "@/lib/password";

function LoginCard() {
  const searchParams = useSearchParams();
  // Set by proxy.ts when it bounces an unauthenticated visit to a specific
  // protected page here -- falls back to /dashboard, which routes by role.
  const callbackUrl = searchParams.get("callbackUrl") ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Checked here as well as on the server, so an obvious mistake is
    // answered instantly rather than after a round trip.
    if (!looksLikeEmail(email)) {
      setError("That doesn't look like an email address");
      return;
    }

    startTransition(async () => {
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.error) {
        // Every refusal looks the same from the provider, by design.
        setError("Email or password is wrong.");
        return;
      }
      // A full load rather than router.push: it guarantees the server
      // renders the next page with the new session cookie.
      window.location.assign(callbackUrl);
    });
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LogIn className="size-5" aria-hidden />
          Welcome back
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive text-pretty">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Sign in
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const INSIDE = [
  "Every video you post, tracked on its own",
  "Campaigns, submissions and earnings in one place",
  "Earnings worked out from each campaign's terms",
];

export default function LoginPage() {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-8 overflow-hidden p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,var(--color-primary)_0%,transparent_60%)] opacity-[0.18]"
      />
      <div className="stagger-in flex w-full max-w-sm flex-col items-center gap-6">
        <Link href="/">
          <BrandWordmark size="lg" />
        </Link>

        <Suspense>
          <LoginCard />
        </Suspense>

        <div className="flex w-full flex-col gap-2.5 text-sm">
          {INSIDE.map((line) => (
            <p key={line} className="flex items-start gap-2 text-muted-foreground">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              {line}
            </p>
          ))}
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            Works with
            <span className="flex items-center gap-1.5">
              <PlatformIcon platform="TIKTOK" className="size-3.5" />
              <PlatformIcon platform="INSTAGRAM" className="size-3.5" />
              <PlatformIcon platform="YOUTUBE" className="size-3.5" />
              <PlatformIcon platform="FACEBOOK" className="size-3.5" />
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
