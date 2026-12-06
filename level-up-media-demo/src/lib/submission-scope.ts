import type { Prisma } from "@/generated/prisma/client";

/**
 * Submissions whose social account is still linked.
 *
 * Removing an account is a soft delete (`LinkedAccount.removedAt`): its
 * posts stay in the database, because some of them earned real money, but
 * nothing on a removed account is waiting for anyone. Every queue and count
 * of clips "awaiting review" filters on this, so the admin Overview, the
 * Submissions queue, "Approve all" and a creator's own counts agree on what
 * is waiting. A removed account's clips once kept the Overview saying "to
 * review" while the queue it links to was empty.
 */
export const ON_LINKED_ACCOUNT = {
  linkedAccount: { removedAt: null },
} satisfies Prisma.SubmissionWhereInput;
