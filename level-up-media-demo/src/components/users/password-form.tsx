"use client";

import { useState, useTransition } from "react";
import { Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { setMyPassword } from "@/actions/password";
import { passwordProblem } from "@/lib/password";

/**
 * Setting a password on an account that already exists.
 *
 * Safe because this person is signed in, so they have already proved the
 * account is theirs.
 */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await setMyPassword(password);
      if (r.error) {
        setError(r.error);
        return;
      }
      setPassword("");
      toast.success(
        hasPassword ? "Password changed" : "Password set — you can sign in with it now",
      );
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-5 text-card-foreground shadow-card ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-center gap-2">
        <KeyRound className="size-4 text-muted-foreground" aria-hidden />
        <h2 className="font-medium">Password</h2>
        {hasPassword ? (
          <Badge variant="success">Set</Badge>
        ) : (
          <Badge variant="secondary">Not set</Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground text-pretty">
        You sign in with your email and password. Change your password here.
      </p>

      <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={submit}>
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="new-password">{hasPassword ? "New password" : "Password"}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 10 characters"
          />
        </div>
        <Button type="submit" disabled={pending || password.length === 0}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {hasPassword ? "Change it" : "Set password"}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive text-pretty">
          {error}
        </p>
      )}
    </section>
  );
}
