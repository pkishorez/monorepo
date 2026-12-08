import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Time extends Context.Service<
  Time,
  {
    readonly now: Effect.Effect<number>;
    readonly changes: Stream.Stream<number>;
  }
>()('JustInCase/service/Time') {}
