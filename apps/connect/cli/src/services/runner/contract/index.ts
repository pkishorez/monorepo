import { Context, Data, type Effect, type Scope } from 'effect';
import type { ModelChoice } from '@kestack/connect-plugin-contract/shared';
import type {
  HostStatus,
  UnknownToken,
} from '@kestack/connect-plugin-contract/server';
import type { Runner as Kind } from '@kestack/connect-plugin-contract/shared';

export class StartFailed extends Data.TaggedError('StartFailed')<{
  readonly why: string;
}> {}

export class MoveFailed extends Data.TaggedError('MoveFailed')<{
  readonly message: string;
}> {}

export class HostFailed extends Data.TaggedError('HostFailed')<{
  readonly message: string;
}> {}

export class Runner extends Context.Service<
  Runner,
  {
    readonly moveDefaults: (
      home: string,
    ) => Effect.Effect<MovedDefaults, MoveFailed>;
    readonly check: (asked: CheckAsked) => Effect.Effect<Checked>;
    readonly begin: (asked: BeginAsked) => Effect.Effect<Begun, MoveFailed>;
    readonly take: (asked: TakeAsked) => Effect.Effect<string, MoveFailed>;
    readonly runner: (kind: Kind) => PluginRunner;
    readonly port: Effect.Effect<number, StartFailed>;
    readonly host: (
      answers: HostAnswers,
    ) => Effect.Effect<number, HostFailed, Scope.Scope>;
  }
>()('Cli/service/Runner') {}

export interface PluginHome {
  readonly folder: string;
  readonly data: string;
  readonly log: string;
}

export interface CheckAsked {
  readonly home: PluginHome;
  readonly tables: string | null;
}

export interface Checked {
  readonly last: string | null;
  readonly breaks: ReadonlyArray<string>;
}

export interface BeginAsked {
  readonly home: PluginHome;
  readonly version: string;
  readonly tables: string | null;
  readonly fresh: boolean;
}

export interface TakeAsked {
  readonly home: PluginHome;
  readonly from: string;
}

export interface Begun {
  readonly previous: string | null;
  readonly setAside: ReadonlyArray<string>;
}

export interface MovedDefaults {
  readonly moved: ReadonlyArray<string>;
  readonly left: ReadonlyArray<string>;
  readonly packages: ReadonlyArray<string>;
}

export type Availability =
  | { readonly _tag: 'Available' }
  | { readonly _tag: 'Unavailable'; readonly why: string };

export interface PluginRunner {
  readonly available: Effect.Effect<Availability>;
  readonly checks: (file: string) => Effect.Effect<ReadonlyArray<string>>;
  readonly start: (
    start: RunnerStart,
  ) => Effect.Effect<Running, StartFailed, Scope.Scope>;
}

export interface RunnerStart {
  readonly id: string;
  readonly file: string;
  readonly data: string;
  readonly computer: string;
  readonly port: number;
  readonly hostPort: number;
  readonly token: string;
  readonly credential: string;
  readonly log: string;
  readonly env: Readonly<Record<string, string>>;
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
  readonly credential: (token: string) => Effect.Effect<string, UnknownToken>;
  readonly models: (
    token: string,
  ) => Effect.Effect<ReadonlyArray<ModelChoice>, UnknownToken>;
}
