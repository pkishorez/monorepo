import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { PluginStatus } from '@kestack/connect-protocol/heartbeat';

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly listing: (account: string) => Stream.Stream<Listing>;
    readonly change: (
      account: string,
      change: Change,
    ) => Effect.Effect<void, Refused>;
    readonly add: (
      account: string,
      source: string,
    ) => Effect.Effect<void, Refused>;
    readonly tokens: (
      account: string,
    ) => Effect.Effect<ReadonlyArray<Token>, Refused>;
    readonly createToken: (
      account: string,
      name: string,
    ) => Effect.Effect<CreatedToken, Refused>;
    readonly revokeToken: (
      account: string,
      id: string,
    ) => Effect.Effect<void, Refused>;
    readonly mcp: Effect.Effect<string>;
  }
>()('Device/service/Cloud') {}

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  reason: Schema.String,
}) {}

export type Runner = 'process' | 'docker';

export type Kind = 'mac' | 'linux' | 'windows';

export interface ComputerPlugin {
  readonly plugin: string;
  readonly title: string | null;
  readonly on: boolean;
  readonly runner: Runner;
  readonly running: boolean;
  readonly status: PluginStatus | null;
  readonly update: string | null;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly kind: Kind | null;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly plugins: ReadonlyArray<ComputerPlugin>;
}

export interface Plugin {
  readonly name: string;
  readonly source: string;
  readonly official: boolean;
}

export type Listing =
  | {
      readonly _tag: 'Listed';
      readonly computers: ReadonlyArray<Computer>;
      readonly plugins: ReadonlyArray<Plugin>;
    }
  | { readonly _tag: 'Unreachable'; readonly reason: string };

interface PluginAt {
  readonly computer: string;
  readonly plugin: string;
}

export type Change =
  | ({ readonly _tag: 'TurnOn'; readonly runner: Runner } & PluginAt)
  | ({ readonly _tag: 'TurnOff' } & PluginAt)
  | ({ readonly _tag: 'Stop' } & PluginAt)
  | ({ readonly _tag: 'Start' } & PluginAt)
  | {
      readonly _tag: 'Rename';
      readonly computer: string;
      readonly displayName: string | null;
    }
  | { readonly _tag: 'RemoveComputer'; readonly computer: string }
  | { readonly _tag: 'RemovePlugin'; readonly plugin: string };

export interface Token {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
}

export interface CreatedToken extends Token {
  readonly token: string;
}
