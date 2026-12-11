import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = ['Unsupported', 'Cancelled', 'Failed'];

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

/** The reason carried by any rejection: web or native. Unknown codes are `Failed`. */
export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};
