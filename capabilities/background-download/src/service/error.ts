import { Schema } from 'effect';
import { reasonOf } from '../plugin/index.ts';

/**
 * A call the platform refused. `Unsupported`: no way to download here.
 * `Exists`: `start` with an id already known. `NotFound`: no such download,
 * or no file for it yet. `Failed`: anything else.
 */
export class DownloadError extends Schema.TaggedError<DownloadError>()(
  'DownloadError',
  {
    reason: Schema.Literals(['Unsupported', 'Exists', 'NotFound', 'Failed']),
    message: Schema.String,
  },
) {}

export const toDownloadError = (error: unknown): DownloadError =>
  new DownloadError({
    reason: reasonOf(error),
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'The download plugin failed.',
  });
