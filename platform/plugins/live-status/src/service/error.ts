import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = ['Denied', 'Failed'];

export class LiveStatusError extends Schema.TaggedError<LiveStatusError>()(
  'LiveStatusError',
  {
    reason: Schema.Literals(['Denied', 'Failed']),
    message: Schema.String,
  },
) {}

const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};

export const toLiveStatusError = (error: unknown): LiveStatusError =>
  new LiveStatusError({
    reason: reasonOf(error),
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'The live status plugin failed.',
  });
