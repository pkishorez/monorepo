import { Context, Data, type Effect } from 'effect';
import type { Version } from '../../../server/rpc/heartbeat/contract/index.js';

export class VersionUnavailable extends Data.TaggedError('VersionUnavailable')<{
  readonly why: string;
}> {}

export class Versions extends Context.Service<
  Versions,
  {
    readonly fetch: (
      plugin: string,
      version: Omit<Version, 'fresh'>,
    ) => Effect.Effect<string, VersionUnavailable>;
    readonly prune: (
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<string>>;
  }
>()('Connect/service/Versions') {}
