import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class NewBuild extends Context.Service<
  NewBuild,
  {
    readonly isReady: Stream.Stream<boolean>;
    readonly take: Effect.Effect<void>;
  }
>()('CloudUi/service/NewBuild') {}
