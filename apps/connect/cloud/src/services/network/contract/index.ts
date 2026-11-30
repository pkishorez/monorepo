import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Network extends Context.Service<
  Network,
  {
    readonly online: Stream.Stream<boolean>;
    readonly retry: Effect.Effect<void>;
  }
>()('Connect/service/Network') {}
