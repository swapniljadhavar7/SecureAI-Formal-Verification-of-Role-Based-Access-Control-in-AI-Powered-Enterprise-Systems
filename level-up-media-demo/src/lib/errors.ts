/**
 * The message a person sees when something unexpected broke. Deliberately
 * says nothing about what -- the real error, stack and inputs go to the
 * activity log for an admin, not to a creator's screen.
 */
export const FRIENDLY_ERROR =
  "Oops, that didn't work. We've logged it and will take a look.";

/**
 * An error that's safe -- and useful -- to show the person who triggered it.
 * "You're not enrolled in that campaign" is one of these. A Prisma constraint
 * violation is not.
 *
 * In production Next.js strips the message off any error thrown from a
 * server action before it reaches the browser, so throwing a plain Error
 * with a helpful message shows the user nothing helpful at all. Actions
 * throw this instead, and runAction turns it into a returned message.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

/** Thrown by requireAdmin / requireUser -- a UserFacingError with a fixed message. */
export class UnauthorizedError extends UserFacingError {
  constructor(message = "You must be logged in") {
    super(message);
    this.name = "UnauthorizedError";
  }
}
