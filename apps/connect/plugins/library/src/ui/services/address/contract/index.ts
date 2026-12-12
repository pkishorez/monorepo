import { Context, type Effect, type Stream } from 'effect';

export class Address extends Context.Service<
  Address,
  {
    readonly asked: Stream.Stream<string | null>;
    readonly drop: Effect.Effect<void>;
  }
>()('Library/service/Address') {}
