import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { PluginStatus } from '@kestack/connect-protocol/heartbeat';

export class Computers extends Context.Service<
  Computers,
  {
    readonly of: (account: string) => Stream.Stream<Listing>;
    readonly change: (
      account: string,
      change: Change,
    ) => Effect.Effect<void, ChangeRefused>;
  }
>()('Device/service/Computers') {}

export class ChangeRefused extends Schema.TaggedError<ChangeRefused>()(
  'ChangeRefused',
  { reason: Schema.String },
) {}

export type Runner = 'process' | 'docker';

export interface Plugin {
  readonly plugin: string;
  readonly runner: Runner;
  readonly running: boolean;
  readonly status: PluginStatus | null;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly plugins: ReadonlyArray<Plugin>;
}

export interface CollectionPlugin {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly hash: string;
  readonly line: string;
  readonly minCli: string;
  readonly owner: string | null;
}

export type Listing =
  | {
      readonly _tag: 'Listed';
      readonly computers: ReadonlyArray<Computer>;
      readonly collection: ReadonlyArray<CollectionPlugin>;
    }
  | { readonly _tag: 'Unreachable'; readonly reason: string };

interface PluginAt {
  readonly computer: string;
  readonly plugin: string;
}

export type Change =
  | ({ readonly _tag: 'TurnOn'; readonly runner: Runner } & PluginAt)
  | ({ readonly _tag: 'Stop' } & PluginAt)
  | ({ readonly _tag: 'Start' } & PluginAt)
  | ({ readonly _tag: 'TurnOff' } & PluginAt)
  | {
      readonly _tag: 'Rename';
      readonly computer: string;
      readonly displayName: string | null;
    }
  | { readonly _tag: 'Remove'; readonly computer: string }
  | { readonly _tag: 'Delete'; readonly plugin: string };
