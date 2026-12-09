import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type {
  Runner,
  Version,
} from '../../../server/rpc/heartbeat/contract/index.js';
import type { PluginUses } from '@kestack/connect-plugin';
import type {
  Directory,
  HostStatus,
  UnknownToken,
} from '@kestack/connect-plugin/host';

export class VersionUnavailable extends Data.TaggedError('VersionUnavailable')<{
  readonly why: string;
}> {}

export class StartFailed extends Data.TaggedError('StartFailed')<{
  readonly why: string;
}> {}

export class MoveFailed extends Data.TaggedError('MoveFailed')<{
  readonly message: string;
}> {}

export class HostFailed extends Data.TaggedError('HostFailed')<{
  readonly message: string;
}> {}

export class Plugins extends Context.Service<
  Plugins,
  {
    readonly version: (
      asked: VersionAsked,
    ) => Effect.Effect<Fetched, VersionUnavailable>;
    readonly moveDefaults: (
      home: string,
    ) => Effect.Effect<MovedDefaults, MoveFailed>;
    readonly begin: (asked: BeginAsked) => Effect.Effect<Begun, MoveFailed>;
    readonly runner: (kind: Runner) => PluginRunner;
    readonly port: Effect.Effect<number, StartFailed>;
    readonly host: (
      answers: HostAnswers,
    ) => Effect.Effect<number, HostFailed, Scope.Scope>;
  }
>()('Connect/service/Plugins') {}

export interface VersionAsked {
  readonly plugin: string;
  readonly version: Omit<Version, 'fresh'>;
  readonly runner: Runner;
}

export interface BeginAsked {
  readonly data: string;
  readonly hash: string;
  readonly fresh: boolean;
}

export interface Begun {
  readonly previous: string | null;
  readonly setAside: ReadonlyArray<string>;
}

export interface MovedDefaults {
  readonly moved: ReadonlyArray<string>;
  readonly left: ReadonlyArray<string>;
}

export interface Fetched {
  readonly file: string;
  readonly uses: PluginUses;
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
