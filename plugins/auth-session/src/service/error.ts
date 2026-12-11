import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = ['Unsupported', 'Cancelled', 'Failed'];

export class AuthSessionError extends Schema.TaggedError<AuthSessionError>()(
  'AuthSessionError',
  {
    reason: Schema.Literals(['Cancelled', 'Failed']),
    message: Schema.String,
  },
) {}

export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};
