import { Context, Data, type Effect, type Scope } from 'effect';
import type { Gate } from '../../harness/contract/index.ts';

interface Opened {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}

export class DoorFailed extends Data.TaggedError('DoorFailed')<{
  readonly why: string;
}> {}

export class Door extends Context.Service<
  Door,
  {
    readonly open: (
      gate: Gate,
    ) => Effect.Effect<Opened, DoorFailed, Scope.Scope>;
  }
>()('Bot/server/Door') {}

export type { Opened };
