import { Context, Data, type Effect } from 'effect';
import type {
  ListedComputer,
  Plugin,
  Report,
} from '../../../server/rpc/heartbeat/contract/index.js';
import type {
  NotYours,
  OwnPlugin,
  Uploaded,
  UploadRefused,
} from '../../../server/rpc/upload/contract/index.js';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly report: (report: Report) => Effect.Effect<ReportAnswer>;
    readonly remove: (id: string) => Effect.Effect<void, CloudUnreachable>;
    readonly upload: (
      upload: Upload,
    ) => Effect.Effect<Uploaded, UploadRefused | CloudUnreachable>;
    readonly yours: Effect.Effect<ReadonlyArray<OwnPlugin>, CloudUnreachable>;
    readonly delete: (
      plugin: string,
    ) => Effect.Effect<void, NotYours | CloudUnreachable>;
  }
>()('Connect/service/Cloud') {}

export interface Upload {
  readonly files: Readonly<Record<string, Uint8Array>>;
  readonly force: boolean;
}

export type ReportAnswer =
  | {
      readonly _tag: 'Answered';
      readonly plugins: ReadonlyArray<Plugin>;
      readonly computers: ReadonlyArray<ListedComputer>;
    }
  | { readonly _tag: 'Unsent'; readonly problem: string }
  | { readonly _tag: 'SignedOut' }
  | { readonly _tag: 'Removed' }
  | { readonly _tag: 'Outdated'; readonly line: string };
