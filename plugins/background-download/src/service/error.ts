import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = [
  'Unsupported',
  'Exists',
  'NotFound',
  'Failed',
];

export class DownloadError extends Schema.TaggedError<DownloadError>()(
  'DownloadError',
  {
    reason: Schema.Literals(['Exists', 'NotFound', 'Failed']),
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
