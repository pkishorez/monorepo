import { Context } from 'effect';
import type { Effect } from 'effect';

export class Copies extends Context.Service<
  Copies,
  {
    readonly forget: (account: string) => Effect.Effect<void>;
  }
>()('Connect/service/Copies') {}
