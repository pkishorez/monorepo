import { Schema } from 'effect';
import { reasonOf } from '../plugin/index.ts';

/**
 * Sign-in did not finish. `Unsupported`: no sign-in sheet here (a browser).
 * `Cancelled`: the person closed the sheet. `Failed`: anything else,
 * including a second `open` while one is showing.
 */
export class AuthSessionError extends Schema.TaggedError<AuthSessionError>()(
  'AuthSessionError',
  {
    reason: Schema.Literals(['Unsupported', 'Cancelled', 'Failed']),
    message: Schema.String,
  },
) {}

export const toAuthSessionError = (error: unknown): AuthSessionError =>
  new AuthSessionError({
    reason: reasonOf(error),
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'The sign-in sheet failed.',
  });
