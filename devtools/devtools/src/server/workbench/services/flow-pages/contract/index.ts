import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  FlowReport,
  ListedFlows,
} from '@kestack/devtools-kabuki/devtools';

export class FlowPageFailed extends Data.TaggedError('FlowPageFailed')<{
  readonly message: string;
}> {}

export class FlowPages extends Context.Service<FlowPages, FlowPagesCalls>()(
  'Workbench/server/FlowPages',
) {}

export type FlowSize = 'phone' | 'desktop';

export type Story = ReadonlyArray<string>;

export interface FlowPagesCalls {
  readonly listed: (
    address: string,
  ) => Effect.Effect<ListedFlows, FlowPageFailed>;
  readonly play: (asked: {
    readonly address: string;
    readonly size: FlowSize;
    readonly stories: ReadonlyArray<Story>;
  }) => Effect.Effect<ReadonlyArray<FlowReport>, FlowPageFailed>;
}
