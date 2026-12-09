import { Schema } from 'effect';

/**
 * Sign-in did not finish. `Cancelled`: the person closed the sheet.
 * `Failed`: anything else, including a second `open` while one is showing.
 */
export class AuthSessionError extends Schema.TaggedError<AuthSessionError>()(
  'AuthSessionError',
  {
    reason: Schema.Literals(['Cancelled', 'Failed']),
    message: Schema.String,
  },
) {}
