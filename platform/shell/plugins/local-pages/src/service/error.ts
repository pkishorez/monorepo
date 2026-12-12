import { Schema } from 'effect';
import type { Reason } from '../contract/index.ts';

const REASONS: ReadonlyArray<Reason> = [
  'Unsupported',
  'Invalid',
  'NotFound',
  'Corrupt',
  'Failed',
];

export class LocalPagesError extends Schema.TaggedError<LocalPagesError>()(
  'LocalPagesError',
  {
    reason: Schema.Literals(['Invalid', 'NotFound', 'Corrupt', 'Failed']),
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
