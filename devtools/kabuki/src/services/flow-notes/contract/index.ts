import { Context } from 'effect';
import type { Effect } from 'effect';
import type { NotedFlows } from '../../../server/rpc/session/contract/index.ts';

export class FlowNotes extends Context.Service<FlowNotes, FlowNotesCalls>()(
  'Devtools/service/FlowNotes',
) {}

export interface FlowNotesCalls {
  readonly read: Effect.Effect<NotedFlows>;
  readonly seen: (flaggedAt: number) => Effect.Effect<ReadonlyArray<string>>;
  readonly keepSeen: (asked: {
    readonly flaggedAt: number;
    readonly flows: ReadonlyArray<string>;
  }) => Effect.Effect<void>;
}
