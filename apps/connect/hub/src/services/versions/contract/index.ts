import { Context, Schema } from 'effect';
import type { Duration, Effect, Stream } from 'effect';

export class Versions extends Context.Service<
  Versions,
  {
    readonly seen: Stream.Stream<Seen>;
    readonly onPhone: Effect.Effect<boolean>;
    readonly pace: Pace;
    readonly running: Effect.Effect<Build>;
    readonly live: Effect.Effect<Build | null>;
    readonly install: Effect.Effect<Build, HubRefused>;
    readonly hidden: Effect.Effect<void>;
    readonly useHub: Effect.Effect<void, HubRefused>;
    readonly show: (seen: Stream.Stream<Seen>) => Effect.Effect<void>;
  }
>()('Device/service/Versions') {}

export class HubRefused extends Schema.TaggedError<HubRefused>()('HubRefused', {
  why: Schema.String,
}) {}

export interface Pace {
  readonly firstCheckAfter: Duration.Input;
  readonly checkEvery: Duration.Input;
  readonly installWithin: Duration.Input;
}

export interface Build {
  readonly id: string | null;
  readonly commit: string | null;
  readonly at: string | null;
}

export type Update =
  | 'Unsupported'
  | 'Installing'
  | 'Ready'
  | 'UpdateReady'
  | 'Updating';

export interface Seen {
  readonly running: Build;
  readonly live: Build | null;
  readonly update: Update;
}
