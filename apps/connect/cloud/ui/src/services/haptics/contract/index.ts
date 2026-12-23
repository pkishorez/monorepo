import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Pattern } from '@kestack/connect-contracts/cloud-ui/for-app-ui';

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
>()('CloudUi/service/Haptics') {}

export type { Pattern } from '@kestack/connect-contracts/cloud-ui/for-app-ui';
