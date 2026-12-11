import { Schema } from 'effect';

/** Sharing did not happen. `Cancelled`: the person closed the sheet. `Failed`: anything else. */
export class ShareError extends Schema.TaggedError<ShareError>()('ShareError', {
  reason: Schema.Literals(['Cancelled', 'Failed']),
  message: Schema.String,
}) {}

/** Whether a rejection means the person closed the sheet: the web's AbortError, or Capacitor's "Share canceled". */
export const cancelled = (error: unknown): boolean => {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? (error as { name: unknown }).name
      : undefined;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return name === 'AbortError' || /cancel/i.test(message);
};
