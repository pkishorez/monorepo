import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { MessagePage } from '@kestack/connect-plugin-code/api';
import type { SessionAt } from '../../../logic/shared/index.ts';

export class TailFailed extends Data.TaggedError('TailFailed')<{
  readonly why: string;
}> {}

export class Tails extends Context.Service<
  Tails,
  {
    readonly ahead: (at: SessionAt) => Effect.Effect<void>;
    readonly open: (at: SessionAt) => Effect.Effect<MessagePage, TailFailed>;
    readonly keep: (at: SessionAt, page: MessagePage) => Effect.Effect<void>;
  }
>()('Code/capability/Tails') {}
