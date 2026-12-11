import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = [
  'Unsupported',
  'Exists',
  'NotFound',
  'Failed',
];

/**
 * A call the platform refused. `Exists`: `start` with an id already known.
 * `NotFound`: no such download, or no file for it yet. `Failed`: anything
 * else, such as a device with no storage for downloads right now; the
 * message says what.
 */
export class DownloadError extends Schema.TaggedError<DownloadError>()(
  'DownloadError',
  {
    reason: Schema.Literals(['Exists', 'NotFound', 'Failed']),
    message: Schema.String,
  },
) {}

/** The reason carried by any rejection: web or native. Unknown codes are `Failed`. */
const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};

export const toDownloadError = (error: unknown): DownloadError => {
  const reason = reasonOf(error);
  return new DownloadError({
    reason: reason === 'Unsupported' ? 'Failed' : reason,
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'The download plugin failed.',
  });
};
