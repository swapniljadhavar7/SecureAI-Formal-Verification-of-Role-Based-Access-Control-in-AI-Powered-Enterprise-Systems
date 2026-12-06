import { AtSign, CalendarDays, KeyRound, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * The account itself, as opposed to the profile on it.
 *
 * Everything else on this page is what brands and admins see -- the name,
 * the niches, the links. This is the other half: which email signs in,
 * how, what the account is allowed to do, and since when. People look for
 * it when something is wrong, so it says the plain facts and nothing it
 * cannot back up.
 */
export function AccountDetails({
  email,
  role,
  hasPassword,
  createdAt,
}: {
  email: string;
  role: string;
  hasPassword: boolean;
  createdAt: Date;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-5 text-card-foreground shadow-card ring-1 ring-foreground/10">
      <h2 className="font-medium">Account</h2>

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Row icon={<AtSign className="size-4" aria-hidden />} label="Email">
          <span className="break-all">{email}</span>
        </Row>

        <Row icon={<KeyRound className="size-4" aria-hidden />} label="Ways in">
          <span className="flex flex-wrap items-center gap-1.5">
            {hasPassword ? (
              <Badge variant="secondary">Password</Badge>
            ) : (
              <span className="text-xs text-muted-foreground">no password set — add one below</span>
            )}
          </span>
        </Row>

        <Row icon={<ShieldCheck className="size-4" aria-hidden />} label="Access">
          <span className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{role === "ADMIN" ? "Admin" : "Creator"}</Badge>
          </span>
        </Row>

        <Row icon={<CalendarDays className="size-4" aria-hidden />} label="Joined">
          {createdAt.toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </Row>
      </dl>
    </section>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}
