import { Context } from 'effect';
import type { Effect } from 'effect';

export class Pages extends Context.Service<
  Pages,
  {
    readonly url: (plugin: string) => Effect.Effect<string | null>;
    readonly back: Effect.Effect<Back | null>;
    readonly open: (url: string) => Effect.Effect<void>;
  }
>()('Device/service/Pages') {}

export interface Back {
  readonly to: string;
  readonly hub: string;
}
