import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { PluginStatus } from '@kestack/connect-protocol/heartbeat';

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly listing: (account: string) => Stream.Stream<Listing>;
    readonly awaitComputer: (account: string) => Effect.Effect<never>;
    readonly change: (
      account: string,
      change: Change,
    ) => Effect.Effect<void, Refused>;
    readonly releases: (
      account: string,
    ) => Stream.Stream<ReadonlyArray<Release>>;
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
  readonly takesLinks: boolean;
  readonly version: string | null;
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

export type PluginKind = 'official' | 'local' | 'other';

export interface Plugin {
  readonly name: string;
  readonly source: string;
  readonly kind: PluginKind;
}

export interface Permissions {
  readonly keys?: ReadonlyArray<string>;
  readonly agents?: boolean;
  readonly files?: boolean;
  readonly network?: boolean;
}

export interface Release {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly version: string | null;
  readonly permissions: Permissions;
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
  | ({ readonly _tag: 'Install'; readonly runner: Runner } & PluginAt)
  | ({ readonly _tag: 'TurnOff' } & PluginAt)
  | ({ readonly _tag: 'Stop' } & PluginAt)
  | ({ readonly _tag: 'Start' } & PluginAt)
  | ({ readonly _tag: 'Reload' } & PluginAt)
  | {
      readonly _tag: 'Rename';
      readonly computer: string;
      readonly displayName: string | null;
    }
  | { readonly _tag: 'RemoveComputer'; readonly computer: string }
  | { readonly _tag: 'RemovePlugin'; readonly plugin: string }
  | {
      readonly _tag: 'Reorder';
      readonly computers: ReadonlyArray<string>;
    };
