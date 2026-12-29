import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Address extends Context.Service<
  Address,
  {
    readonly now: Effect.Effect<string>;
    readonly moves: Stream.Stream<string>;
    readonly show: (trail: ReadonlyArray<string>) => Effect.Effect<void>;
    readonly untilBack: Effect.Effect<void>;
  }
>()('ConnectUi/service/Address') {}
