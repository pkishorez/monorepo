import { Schema, type Effect, type Stream } from 'effect';
import type { Unavailable } from '@kestack/web-platform/plugins';
import type { LocationError } from './error.ts';

export const Position = Schema.Struct({
  timestamp: Schema.Number,
  latitude: Schema.Number,
  longitude: Schema.Number,
  accuracy: Schema.Number,
  altitude: Schema.NullOr(Schema.Number),
  speed: Schema.NullOr(Schema.Number),
  heading: Schema.NullOr(Schema.Number),
});
export type Position = typeof Position.Type;

export interface LocateOptions {
  readonly precise?: boolean;
  readonly timeoutMillis?: number;
}

export interface Ready {
  readonly _tag: 'Ready';
  readonly current: (
    options?: LocateOptions,
  ) => Effect.Effect<Position, LocationError>;
  readonly watch: (
    options?: LocateOptions,
  ) => Stream.Stream<Position, LocationError>;
}

export interface NeedsPermission {
  readonly _tag: 'NeedsPermission';
  readonly request: Effect.Effect<LocationSupport>;
}

export interface Denied {
  readonly _tag: 'Denied';
}

export type NoLocation = Unavailable<
  'BrowserLacksGeolocation' | 'ServicesOff' | 'AppLacksPlugin'
>;

export type LocationSupport = Ready | NeedsPermission | Denied | NoLocation;
