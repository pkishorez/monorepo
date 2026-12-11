import { Schema } from 'effect';

/**
 * Reading a position failed. `Denied`: the person took the permission
 * back. `NoFix`: the device could not tell where it is. `Timeout`: no fix
 * in time. `ServicesOff`: location services were switched off. `Failed`:
 * anything else.
 */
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

/** Why a call failed, from a web `GeolocationPositionError` or a native rejection. */
type Reason = 'Denied' | 'NoFix' | 'Timeout' | 'ServicesOff' | 'Failed';

/** The reason carried by any failure, web or native. */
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
