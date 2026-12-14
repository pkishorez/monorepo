import { Context, type Effect } from 'effect';
import type { KeyState } from '../../../../actions.ts';

export class Key extends Context.Service<
  Key,
  {
    readonly value: Effect.Effect<string | undefined>;
    readonly state: Effect.Effect<typeof KeyState.Type>;
  }
>()('Director/server/Key') {}
