import { Cause, Effect, Layer, Queue, Stream } from 'effect';
import type { Spot } from '../../../server/rpc/contract/index.ts';
import {
  Geolocation,
  LocationRefused,
  type Permission,
} from '../contract/index.ts';

/*
 * The device's location, from the browser. Reading the permission never
 * asks; watching does, the first time, so the app watches only after a
 * person chooses to turn their location on. A timeout is no failure: the
 * browser keeps trying, and the next fix arrives as usual.
 *
 * Whether a person paused sharing is kept on this device, per account, so
 * a reload never starts sharing again. When the device can't say, sharing
 * stays paused.
 */

const OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 10_000,
  timeout: 30_000,
};

const located = (): boolean =>
  typeof navigator !== 'undefined' && 'geolocation' in navigator;

const permission: Effect.Effect<Permission> = Effect.promise(async () => {
  if (!located()) return 'unavailable';
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return 'prompt';
  }
});

const pausedKey = (account: string) => `just-in-case:paused:${account}`;

const paused = (account: string) =>
  Effect.sync(() => {
    try {
      return localStorage.getItem(pausedKey(account)) !== null;
    } catch {
      return true;
    }
  });

const setPaused = (account: string, pause: boolean) =>
  Effect.sync(() => {
    try {
      if (pause) localStorage.setItem(pausedKey(account), '1');
      else localStorage.removeItem(pausedKey(account));
    } catch {
      return;
    }
  });

const spotOf = ({ coords, timestamp }: GeolocationPosition): Spot => ({
  lat: coords.latitude,
  lng: coords.longitude,
  accuracy: coords.accuracy,
  at: timestamp,
});

const refusedBy = (error: GeolocationPositionError) =>
  new LocationRefused({
    reason: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable',
  });

const watch = Stream.callback<Spot, LocationRefused>((queue) =>
  located()
    ? Effect.acquireRelease(
        Effect.sync(() =>
          navigator.geolocation.watchPosition(
            (position) => Queue.offerUnsafe(queue, spotOf(position)),
            (error) => {
              if (error.code !== error.TIMEOUT)
                Queue.failCauseUnsafe(queue, Cause.fail(refusedBy(error)));
            },
            OPTIONS,
          ),
        ),
        (id) => Effect.sync(() => navigator.geolocation.clearWatch(id)),
      )
    : Queue.fail(queue, new LocationRefused({ reason: 'unavailable' })),
);

export const geolocationLayer = Layer.succeed(
  Geolocation,
  Geolocation.of({ permission, watch, paused, setPaused }),
);
