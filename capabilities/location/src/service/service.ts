import {
  hasNativeVersion,
  platform as here,
  plugin as pluginFor,
  unavailable,
  type Platform,
} from '@kestack/web-platform/capabilities';
import { Cause, Context, Effect, Layer, Queue, Stream } from 'effect';
import {
  PLUGIN_NAME,
  reasonOf,
  type GeolocationPlugin,
  type Position as Raw,
  type PositionOptions,
} from '../plugin/index.ts';
import { toLocationError, type LocationError } from './error.ts';
import type {
  LocateOptions,
  LocationSupport,
  Position,
  Ready,
} from './support.ts';

const toPosition = ({ timestamp, coords }: Raw): Position => ({
  timestamp,
  latitude: coords.latitude,
  longitude: coords.longitude,
  accuracy: coords.accuracy,
  altitude: coords.altitude ?? null,
  speed: coords.speed ?? null,
  heading: coords.heading ?? null,
});

const optionsOf = ({
  precise = false,
  timeoutMillis = 15_000,
}: LocateOptions = {}): PositionOptions => ({
  enableHighAccuracy: precise,
  timeout: timeoutMillis,
  maximumAge: 0,
});

const ready = (plugin: GeolocationPlugin): Ready => ({
  _tag: 'Ready',
  current: (options) =>
    Effect.tryPromise({
      try: () => plugin.getCurrentPosition(optionsOf(options)),
      catch: toLocationError,
    }).pipe(Effect.map(toPosition)),
  watch: (options) =>
    Stream.callback<Position, LocationError>((queue) =>
      Effect.acquireRelease(
        Effect.tryPromise({
          try: () =>
            plugin.watchPosition(optionsOf(options), (position, error) => {
              if (position !== null)
                Queue.offerUnsafe(queue, toPosition(position));
              else if (error !== undefined)
                Queue.failCauseUnsafe(
                  queue,
                  Cause.fail(toLocationError(error)),
                );
            }),
          catch: toLocationError,
        }),
        (id) => Effect.promise(() => plugin.clearWatch({ id })),
      ),
    ),
});

/** Where the page is and what runs there, as the service reads them. */
export interface Here {
  readonly on: Platform;
  readonly native: boolean;
  readonly locates: boolean;
}

/** The support union for `here`, over `plugin`, read afresh each time. */
export const supportOf = (
  plugin: GeolocationPlugin,
  { on, native, locates }: Here,
): Effect.Effect<LocationSupport> => {
  if (!native && !locates)
    return Effect.succeed(
      unavailable(
        on.shell === 'web' || on.shell === 'desktop'
          ? 'BrowserLacksGeolocation'
          : 'AppLacksPlugin',
        on,
      ),
    );
  const read = (
    asked: () => Promise<{ location: string }>,
  ): Effect.Effect<LocationSupport> =>
    Effect.tryPromise({ try: asked, catch: (error) => error }).pipe(
      Effect.map(({ location }): LocationSupport => {
        if (location === 'granted') return ready(plugin);
        if (location === 'denied') return { _tag: 'Denied' };
        return {
          _tag: 'NeedsPermission',
          request: read(() => plugin.requestPermissions()),
        };
      }),
      Effect.catch((error) =>
        Effect.succeed(
          reasonOf(error) === 'ServicesOff'
            ? unavailable('ServicesOff', on)
            : reasonOf(error) === 'Denied'
              ? ({ _tag: 'Denied' } as const)
              : unavailable('BrowserLacksGeolocation', on),
        ),
      ),
    );
  return read(() => plugin.checkPermissions());
};

const plugin = (): GeolocationPlugin =>
  pluginFor<GeolocationPlugin>(PLUGIN_NAME, {
    web: () =>
      import('../web/page/index.ts').then((page) => new page.GeolocationWeb()),
  });

const canLocate = () =>
  typeof navigator !== 'undefined' && navigator.geolocation !== undefined;

/** Where the device is, once or as it moves, with the person's permission. */
export class Location extends Context.Service<
  Location,
  {
    /** What location can do here: `Ready`, `NeedsPermission`, `Denied`, or `Unavailable` and why. Read afresh each time. */
    readonly support: Effect.Effect<LocationSupport>;
  }
>()('@kestack/capability-location/Location') {
  static readonly layer: Layer.Layer<Location> = Layer.sync(Location, () => ({
    support: Effect.suspend(() =>
      supportOf(plugin(), {
        on: here(),
        native: hasNativeVersion(PLUGIN_NAME),
        locates: canLocate(),
      }),
    ),
  }));
}
