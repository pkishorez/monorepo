import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Doors extends Context.Service<
  Doors,
  {
    readonly known: (account: string) => Stream.Stream<ReadonlyArray<string>>;
    readonly opened: (plugin: string, account: string) => Effect.Effect<void>;
    readonly keepAccounts: (keep: ReadonlyArray<string>) => Effect.Effect<void>;
    readonly keepComputers: (
      plugin: string,
      account: string,
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<void>;
    readonly keepCode: (plugin: string) => Effect.Effect<void, string>;
  }
>()('Device/service/Doors') {}
