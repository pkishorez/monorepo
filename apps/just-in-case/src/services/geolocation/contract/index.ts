import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Spot } from '../../../server/rpc/contract/index.ts';

export class LocationRefused extends Schema.TaggedError<LocationRefused>()(
  'LocationRefused',
  { reason: Schema.Literals(['denied', 'unavailable']) },
) {}

export class Geolocation extends Context.Service<
  Geolocation,
  {
    readonly permission: Effect.Effect<Permission>;
    readonly watch: Stream.Stream<Spot, LocationRefused>;
    readonly paused: (account: string) => Effect.Effect<boolean>;
    readonly setPaused: (
      account: string,
      paused: boolean,
    ) => Effect.Effect<void>;
  }
>()('JustInCase/service/Geolocation') {}

export type Permission = 'granted' | 'prompt' | 'denied' | 'unavailable';
