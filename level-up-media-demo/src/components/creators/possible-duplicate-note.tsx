import Link from "next/link";
import type { PossibleDuplicate } from "@/lib/email-address-server";

/**
 * "Possibly the same person as …", beside an applicant: the same inbox spelt
 * two ways, or the same social account linked on both. Shown so whoever
 * decides can tell; nothing is merged or blocked on it.
 */
export function PossibleDuplicateNote({
  duplicates,
  hrefFor = (id) => `/admin/creators/${id}`,
}: {
  duplicates: PossibleDuplicate[];
  /** Where each other account links; null for no link. */
  hrefFor?: ((id: string) => string) | null;
}) {
  if (duplicates.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-1 rounded-md border border-warning/40 bg-warning/10 p-2 text-xs">
      <span className="font-medium">Possibly the same person as</span>
      {duplicates.map((other) => (
        <span key={other.id}>
          {hrefFor ? (
            <Link href={hrefFor(other.id)} className="underline underline-offset-4">
              {other.displayName}
            </Link>
          ) : (
            other.displayName
          )}{" "}
          <span className="text-muted-foreground">
            ({other.email}, {other.why})
          </span>
        </span>
      ))}
    </div>
  );
}
