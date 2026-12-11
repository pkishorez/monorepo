import { Schema } from 'effect';

export class ShareError extends Schema.TaggedError<ShareError>()('ShareError', {
  reason: Schema.Literals(['Cancelled', 'Failed']),
  message: Schema.String,
}) {}

export const cancelled = (error: unknown): boolean => {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? (error as { name: unknown }).name
      : undefined;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return name === 'AbortError' || /cancel/i.test(message);
};
