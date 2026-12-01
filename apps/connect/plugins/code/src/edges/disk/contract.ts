import { Context, type Effect } from 'effect';

export class Disk extends Context.Service<
  Disk,
  {
    readonly find: (command: string) => Effect.Effect<string | null>;
    readonly scratch: Effect.Effect<string>;
  }
>()('Code/server/Disk') {}
