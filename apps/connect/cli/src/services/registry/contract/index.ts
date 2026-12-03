import { Context, Data, type Effect, type Stream } from 'effect';
import type {
  Listing,
  Listings,
  RegistryFile,
  RegistryFileName,
} from '@kestack/connect-registry';
import type { AddSource } from '@kestack/connect-registry/folder';
import type { Release } from '../../../server/rpc/heartbeat/contract/index.js';

export class PackageUnavailable extends Data.TaggedError('PackageUnavailable')<{
  readonly why: string;
}> {}

export class RegistryRefused extends Data.TaggedError('RegistryRefused')<{
  readonly why: string;
}> {}

export class Registry extends Context.Service<
  Registry,
  {
    readonly locals: Stream.Stream<Listings>;
    readonly reserve: (names: ReadonlyArray<string>) => Effect.Effect<void>;
    readonly add: (
      source: AddSource,
    ) => Effect.Effect<Listing, RegistryRefused>;
    readonly remove: (name: string) => Effect.Effect<boolean, RegistryRefused>;
    readonly file: (
      hash: string,
      file: RegistryFileName,
    ) => Effect.Effect<RegistryFile | null>;
    readonly package: (
      plugin: string,
      release: Release,
    ) => Effect.Effect<string, PackageUnavailable>;
    readonly prune: (
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<string>>;
  }
>()('Connect/service/Registry') {}

export type { AddSource };
