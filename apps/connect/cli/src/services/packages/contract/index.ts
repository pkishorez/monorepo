import { Context, Data, type Effect } from 'effect';
import type { Release } from '../../../server/rpc/heartbeat/contract/index.js';

export class PackageUnavailable extends Data.TaggedError('PackageUnavailable')<{
  readonly why: string;
}> {}

export class Packages extends Context.Service<
  Packages,
  {
    readonly package: (
      plugin: string,
      release: Release,
    ) => Effect.Effect<string, PackageUnavailable>;
    readonly prune: (
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<string>>;
  }
>()('Connect/service/Packages') {}
