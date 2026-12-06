import { promises as dns } from "node:dns";
import { prisma } from "@/lib/prisma";
import { canonicalMailbox, isKnownProvider, splitEmail } from "@/lib/email-address";

/**
 * The server half of email checking (the rules are in `email-address.ts`):
 * whether a domain can receive mail, and which accounts share an inbox.
 */

const DNS_TIMEOUT_MS = 3_000;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })),
        DNS_TIMEOUT_MS,
      ),
    ),
  ]);
}

/**
 * "no" only when DNS says the domain doesn't exist or has nowhere to
 * deliver mail. A DNS hiccup is "unknown", and a sign-up is never refused
 * on "unknown": a slow resolver mustn't lock people out.
 */
export async function domainAcceptsMail(domain: string): Promise<"yes" | "no" | "unknown"> {
  if (isKnownProvider(domain)) return "yes";
  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    if (mx.some((record) => record.exchange && record.exchange !== ".")) return "yes";
    return "no"; // a "null MX": the domain says it takes no mail
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ENOTFOUND") return "no";
    if (code === "ENODATA") {
      // No MX, but mail falls back to the domain's own address if it has one.
      try {
        const a = await withTimeout(dns.resolve4(domain));
        return a.length > 0 ? "yes" : "no";
      } catch (inner) {
        const innerCode = (inner as { code?: string }).code;
        return innerCode === "ENOTFOUND" || innerCode === "ENODATA" ? "no" : "unknown";
      }
    }
    return "unknown";
  }
}

/**
 * The inbox an email column reaches, in SQL, matching `canonicalMailbox`:
 * the +tag dropped, and for Gmail the dots too.
 */
const CANONICAL_SQL = `
  CASE WHEN split_part(lower(email), '@', 2) IN ('gmail.com', 'googlemail.com')
    THEN replace(regexp_replace(split_part(lower(email), '@', 1), '\\+.*$', ''), '.', '') || '@gmail.com'
    ELSE regexp_replace(split_part(lower(email), '@', 1), '\\+.*$', '') || '@' || split_part(lower(email), '@', 2)
  END`;

type AccountRow = { id: string; email: string; displayName: string };

/** Accounts that deliver to the same inbox as `email`, the exact match included. */
export async function accountsSharingInbox(email: string): Promise<AccountRow[]> {
  if (!splitEmail(email)) return [];
  return prisma.$queryRawUnsafe<AccountRow[]>(
    `SELECT id, email, "displayName" FROM "User" WHERE ${CANONICAL_SQL} = $1 ORDER BY "createdAt" ASC`,
    canonicalMailbox(email),
  );
}

export type PossibleDuplicate = { id: string; displayName: string; email: string; why: string };

/**
 * For each of `userIds`, the other accounts that look like the same person:
 * the same inbox (Gmail dots, +tags), or the same social account linked on
 * both. Shown to admins beside an applicant; nothing is merged or blocked.
 */
export async function possibleDuplicates(
  userIds: string[],
): Promise<Map<string, PossibleDuplicate[]>> {
  const result = new Map<string, PossibleDuplicate[]>();
  if (userIds.length === 0) return result;
  const add = (userId: string, other: AccountRow, why: string) => {
    if (other.id === userId) return;
    const list = result.get(userId) ?? [];
    if (!list.some((d) => d.id === other.id)) {
      list.push({ id: other.id, displayName: other.displayName, email: other.email, why });
    }
    result.set(userId, list);
  };

  const inboxRows = await prisma.$queryRawUnsafe<(AccountRow & { inbox: string })[]>(
    `WITH people AS (SELECT id, email, "displayName", ${CANONICAL_SQL} AS inbox FROM "User")
     SELECT p.id, p.email, p."displayName", p.inbox FROM people p
     WHERE p.inbox IN (SELECT inbox FROM people WHERE id = ANY($1::text[]))`,
    userIds,
  );
  const byInbox = new Map<string, AccountRow[]>();
  for (const row of inboxRows) byInbox.set(row.inbox, [...(byInbox.get(row.inbox) ?? []), row]);
  for (const row of inboxRows) {
    if (!userIds.includes(row.id)) continue;
    for (const other of byInbox.get(row.inbox) ?? []) add(row.id, other, "same email inbox");
  }

  const mine = await prisma.linkedAccount.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, platform: true, handle: true },
  });
  if (mine.length > 0) {
    const shared = await prisma.linkedAccount.findMany({
      where: {
        OR: mine.map((a) => ({
          platform: a.platform,
          handle: { equals: a.handle, mode: "insensitive" as const },
        })),
        userId: { notIn: userIds },
      },
      select: {
        platform: true,
        handle: true,
        user: { select: { id: true, email: true, displayName: true } },
      },
    });
    for (const account of mine) {
      for (const other of shared) {
        if (
          other.platform === account.platform &&
          other.handle.toLowerCase() === account.handle.toLowerCase()
        ) {
          add(
            account.userId,
            other.user,
            `same ${account.platform.toLowerCase()} @${account.handle}`,
          );
        }
      }
    }
  }
  return result;
}
