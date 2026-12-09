import { Schema } from 'effect';
import { reasonOf } from '../plugin/index.ts';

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
