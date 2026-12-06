import type { ZodError } from "zod";

export type FieldErrors = Record<string, string>;

/** What every form action returns: a message for the form, and/or one per field. */
export type FormActionState = {
  error?: string;
  fieldErrors?: FieldErrors;
  saved?: boolean;
};

/**
 * Turns a zod failure into errors keyed by form field name, so each lands
 * under the input it's about instead of as one line at the bottom. The
 * first message per field wins; `aliases` maps schema paths whose form
 * field is named differently (cents in the schema, dollars in the input).
 */
export function fieldErrorsFrom(
  error: ZodError,
  aliases: Record<string, string> = {}
): FormActionState {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const head = issue.path[0];
    if (head === undefined) continue;
    const name = aliases[String(head)] ?? String(head);
    if (!(name in fieldErrors)) fieldErrors[name] = issue.message;
  }
  const first = error.issues[0]?.message ?? "Check the form and try again";
  return { error: first, fieldErrors };
}
