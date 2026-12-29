import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Pattern } from '@kestack/plugin-haptics';

export class HapticsUnavailable extends Data.TaggedError('HapticsUnavailable')<{
  readonly message: string;
}> {}

export class Haptics extends Context.Service<
  Haptics,
  {
    readonly play: (
      pattern: Pattern,
    ) => Effect.Effect<void, HapticsUnavailable>;
  }
>()('ConnectUi/service/Haptics') {}

export type { Pattern } from '@kestack/plugin-haptics';
