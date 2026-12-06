import { prisma } from "@/lib/prisma";
import type { ActivityKind, Prisma } from "@/generated/prisma/client";

export type ActivityInput = {
  kind: ActivityKind;
  /** Stable dotted identifier: "campaign.apply", "creator.suspend". */
  action: string;
  message: string;
  actorId?: string | null;
  actorEmail?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  details?: Prisma.InputJsonValue;
};

/**
 * Records one thing that happened. Never throws and never blocks: a log
 * write failing must not turn a successful action into a failed one, and a
 * slow one must not make the user wait. The trade is that a log line can be
 * lost if the database is unreachable -- acceptable, since in that state the
 * action itself has bigger problems.
 */
export function logActivity(input: ActivityInput): void {
  void prisma.activityLog
    .create({
      data: {
        kind: input.kind,
        action: input.action,
        message: input.message,
        actorId: input.actorId ?? null,
        actorEmail: input.actorEmail ?? null,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        details: input.details ?? undefined,
      },
    })
    .catch((err: unknown) => {
      console.error("activity log write failed", input.action, err);
    });
}

/** Everything worth keeping about a thrown error, flattened for JSON storage. */
export function describeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const described: Record<string, unknown> = {
      name: error.name,
      message: error.message,
      stack: error.stack ?? null,
    };
    // Prisma and most SDKs hang their useful fields (code, meta, status)
    // straight on the error object rather than in the message.
    for (const key of ["code", "meta", "status", "statusCode", "type", "cause"]) {
      const value = (error as unknown as Record<string, unknown>)[key];
      if (value !== undefined) {
        described[key] = value instanceof Error ? describeError(value) : value;
      }
    }
    return described;
  }
  return { value: String(error) };
}

/**
 * Records an unexpected failure with enough context to reproduce it: what was
 * being attempted, by whom, with what inputs, and the full error.
 */
export function logError(input: {
  action: string;
  error: unknown;
  actorId?: string | null;
  actorEmail?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  context?: Record<string, unknown>;
}): void {
  const described = describeError(input.error);
  logActivity({
    kind: "ERROR",
    action: input.action,
    message: typeof described.message === "string" ? described.message : "Unexpected error",
    actorId: input.actorId,
    actorEmail: input.actorEmail,
    targetType: input.targetType,
    targetId: input.targetId,
    details: {
      error: described,
      ...(input.context ? { context: input.context } : {}),
    } as Prisma.InputJsonValue,
  });
}
