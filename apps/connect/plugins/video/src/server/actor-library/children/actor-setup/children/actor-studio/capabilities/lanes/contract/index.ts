import { Context, type Effect } from 'effect';

export class Lanes extends Context.Service<
  Lanes,
  {
    readonly take: (
      lane: Lane,
    ) => <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
  }
>()('Studio/capability/Lanes') {}

export type Lane = 'network' | 'heavy';
