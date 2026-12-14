import { Context, Data, type Effect } from 'effect';
import type {
  PluginRun,
  Report,
} from '@kestack/connect-cloud-contract/heartbeat';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class Heartbeat extends Context.Service<
  Heartbeat,
  {
    readonly report: (report: Report) => Effect.Effect<ReportAnswer>;
    readonly remove: (id: string) => Effect.Effect<void, CloudUnreachable>;
  }
>()('Cli/service/Heartbeat') {}

export type ReportAnswer =
  | {
      readonly _tag: 'Answered';
      readonly plugins: ReadonlyArray<PluginRun>;
    }
  | { readonly _tag: 'Unsent'; readonly problem: string }
  | { readonly _tag: 'SignedOut' }
  | { readonly _tag: 'Removed' }
  | { readonly _tag: 'Outdated'; readonly line: string };
