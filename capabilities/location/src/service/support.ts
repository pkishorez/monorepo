import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/capabilities';
import type { LocationError } from './error.ts';

/** Where the device is: plain data, so a page can keep it in its Model. */
export const Position = Schema.Struct({
  timestamp: Schema.Number,
  latitude: Schema.Number,
  longitude: Schema.Number,
  /** Metres, at 95% confidence. */
  accuracy: Schema.Number,
  altitude: Schema.NullOr(Schema.Number),
  speed: Schema.NullOr(Schema.Number),
  heading: Schema.NullOr(Schema.Number),
});
export type Position = typeof Position.Type;

export interface LocateOptions {
  /** GPS rather than Wi-Fi and cell towers: closer, slower, and harder on the battery. */
  readonly precise?: boolean;
  /** How long to wait for a fix. */
  readonly timeoutMillis?: number;
}

/** The person allowed it: read where the device is, once or as it moves. */
export interface Ready {
  readonly _tag: 'Ready';
  readonly current: (
    options?: LocateOptions,
  ) => Effect.Effect<Position, LocationError>;
  /** Every new position until the stream is stopped, which stops the watch. */
  readonly watch: (
    options?: LocateOptions,
  ) => Stream.Stream<Position, LocationError>;
}

/** Not asked yet: `request` asks, and answers with what is possible then. */
export interface NeedsPermission {
  readonly _tag: 'NeedsPermission';
  readonly request: Effect.Effect<LocationSupport>;
}

/** The person said no. Only they can change it, in the browser's or the system's settings. */
export interface Denied {
  readonly _tag: 'Denied';
}

/**
 * Why there is no location. `BrowserLacksGeolocation`: no Geolocation API,
 * or a page not on https. `ServicesOff`: the device's location services
 * are switched off. `AppLacksPlugin`: an app built without
 * `@capacitor/geolocation` whose web view has no location either.
 */
export type NoLocation = Unavailable<
  'BrowserLacksGeolocation' | 'ServicesOff' | 'AppLacksPlugin'
>;

/** What location can do where the page runs. */
export type LocationSupport = Ready | NeedsPermission | Denied | NoLocation;
