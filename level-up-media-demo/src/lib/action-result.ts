import { unstable_rethrow } from "next/navigation";
import { logActivity, logError, type ActivityInput } from "@/lib/activity-log";
import { getSession } from "@/lib/session";
import { FRIENDLY_ERROR, UserFacingError } from "@/lib/errors";

export { FRIENDLY_ERROR, UserFacingError, UnauthorizedError } from "@/lib/errors";

export type ActionResult<T = void> =
  | { error: string; data?: undefined }
  | { error?: undefined; data: T };

type ActionMeta = Omit<ActivityInput, "message" | "actorId" | "actorEmail"> & {
  /** What to write to the activity log on success. Skipped when omitted. */
  success?: string | ((data: unknown) => string);
  /** Extra context worth keeping if this fails. Never shown to the user. */
  context?: Record<string, unknown>;
};

/**
 * Runs an action and turns every outcome into a plain returned value.
 *
 *   - A UserFacingError comes back as its own message.
 *   - Any other throw is logged in full (stack, inputs, actor) and comes back
 *     as FRIENDLY_ERROR, so a database or third-party failure is never a
 *     wall of text on someone's screen -- and never silently lost either.
 *   - Next's own redirect()/notFound() signals pass straight through.
 *
 * Success is logged too when `success` is given, which is what makes the
 * activity log an audit trail rather than just an error log.
 */
export async function runAction<T>(
  meta: ActionMeta,
  fn: () => Promise<T>
): Promise<ActionResult<T>> {
  const session = await getSession().catch(() => null);
  const actorId = session?.user?.id ?? null;
  const actorEmail = session?.user?.email ?? null;

  try {
    const data = await fn();

    if (meta.success !== undefined) {
      logActivity({
        kind: meta.kind,
        action: meta.action,
        message: typeof meta.success === "function" ? meta.success(data) : meta.success,
        actorId,
        actorEmail,
        targetType: meta.targetType,
        targetId: meta.targetId,
        details: meta.details,
      });
    }

    return { data };
  } catch (error) {
    unstable_rethrow(error);

    if (error instanceof UserFacingError) {
      return { error: error.message };
    }

    logError({
      action: meta.action,
      error,
      actorId,
      actorEmail,
      targetType: meta.targetType,
      targetId: meta.targetId,
      context: meta.context,
    });

    return { error: FRIENDLY_ERROR };
  }
}
