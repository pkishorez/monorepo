import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type {
  Release,
  Runner,
} from '../../../server/rpc/heartbeat/contract/index.js';
import type { CustomManifest } from '../../../server/rpc/computer/contract/index.js';
import type {
  Directory,
  HostStatus,
  UnknownToken,
} from '../../../server/rpc/host/contract/index.js';

export class ReleaseUnavailable extends Data.TaggedError('ReleaseUnavailable')<{
  readonly why: string;
}> {}

export class StartFailed extends Data.TaggedError('StartFailed')<{
  readonly why: string;
}> {}

export class HostFailed extends Data.TaggedError('HostFailed')<{
  readonly message: string;
}> {}

export class Plugins extends Context.Service<
  Plugins,
  {
    readonly release: (
      asked: ReleaseAsked,
    ) => Effect.Effect<string, ReleaseUnavailable>;
    readonly runner: (kind: Runner) => PluginRunner;
    readonly port: Effect.Effect<number, StartFailed>;
    readonly host: (
      answers: HostAnswers,
    ) => Effect.Effect<number, HostFailed, Scope.Scope>;
    readonly customs: (
      folder: string,
    ) => Effect.Effect<ReadonlyArray<FoundCustom>>;
    readonly page: (file: string) => Effect.Effect<string | null>;
  }
>()('Connect/service/Plugins') {}

export interface FoundCustom {
  readonly manifest: CustomManifest;
  readonly hash: string;
  readonly page: string;
  readonly file: string;
  readonly pageFile: string;
}

export interface ReleaseAsked {
  readonly plugin: string;
  readonly release: Release;
  readonly runner: Runner;
}

export type Availability =
  | { readonly _tag: 'Available' }
  | { readonly _tag: 'Unavailable'; readonly why: string };

export interface PluginRunner {
  readonly available: Effect.Effect<Availability>;
  readonly start: (
    start: RunnerStart,
  ) => Effect.Effect<Running, StartFailed, Scope.Scope>;
}

export interface RunnerStart {
  readonly id: string;
  readonly file: string;
  readonly data: string;
  readonly assets: string;
  readonly port: number;
  readonly hostPort: number;
  readonly token: string;
  readonly log: string;
}

export interface Running {
  readonly exited: Effect.Effect<Exited>;
  readonly tail: Effect.Effect<ReadonlyArray<string>>;
  readonly stop: Effect.Effect<void>;
}

export interface Exited {
  readonly code: number | null;
  readonly log: ReadonlyArray<string>;
}

export interface HostAnswers {
  readonly setStatus: (
    token: string,
    status: HostStatus,
  ) => Effect.Effect<void, UnknownToken>;
  readonly directory: (token: string) => Stream.Stream<Directory, UnknownToken>;
}
