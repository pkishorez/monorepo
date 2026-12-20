import { Schema } from 'effect';

export class LocationError extends Schema.TaggedError<LocationError>()(
  'LocationError',
  {
    reason: Schema.Literals([
      'Denied',
      'NoFix',
      'Timeout',
      'ServicesOff',
      'Failed',
    ]),
    message: Schema.String,
  },
) {}

type Reason = 'Denied' | 'NoFix' | 'Timeout' | 'ServicesOff' | 'Failed';

export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  const message = (
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error)
  ).toLowerCase();
  if (code === 1 || message.includes('denied')) return 'Denied';
  if (code === 2) return 'NoFix';
  if (code === 3 || message.includes('timeout')) return 'Timeout';
  if (message.includes('not enabled') || message.includes('services'))
    return 'ServicesOff';
  return 'Failed';
};

export const toLocationError = (error: unknown): LocationError =>
  new LocationError({
    reason: reasonOf(error),
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : 'Location failed.',
  });
