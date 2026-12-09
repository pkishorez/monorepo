import { Context } from 'effect';
import type { Effect } from 'effect';

export class Tabs extends Context.Service<
  Tabs,
  {
    readonly last: (account: string) => Effect.Effect<string | null>;
    readonly keep: (account: string, tab: string) => Effect.Effect<void>;
  }
>()('Device/service/Tabs') {}
