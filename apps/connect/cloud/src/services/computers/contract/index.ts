import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { PluginStatus } from '@kestack/connect-plugin';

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

export interface Instance {
  readonly plugin: string;
  readonly name: string;
  readonly runner: Runner;
  readonly running: boolean;
  readonly status: PluginStatus | null;
}

export interface LocalPlugin {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly hash: string;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly instances: ReadonlyArray<Instance>;
  readonly locals: ReadonlyArray<LocalPlugin>;
}

export interface CatalogPlugin {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly hash: string;
  readonly line: string;
  readonly minConnect: string;
}

export type Listing =
  | {
      readonly _tag: 'Listed';
      readonly computers: ReadonlyArray<Computer>;
      readonly catalog: ReadonlyArray<CatalogPlugin>;
    }
  | { readonly _tag: 'Unreachable'; readonly reason: string };

interface InstanceAt {
  readonly computer: string;
  readonly plugin: string;
  readonly name: string;
}

export type Change =
  | ({ readonly _tag: 'Add'; readonly runner: Runner } & InstanceAt)
  | ({ readonly _tag: 'Stop' } & InstanceAt)
  | ({ readonly _tag: 'Start' } & InstanceAt)
  | ({ readonly _tag: 'Delete' } & InstanceAt)
  | {
      readonly _tag: 'Rename';
      readonly computer: string;
      readonly displayName: string | null;
    }
  | { readonly _tag: 'Remove'; readonly computer: string };
