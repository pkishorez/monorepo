import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  Bundle,
  BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import type {
  CallAsked,
  CallFailed,
  Encoded,
  FileAsked,
  FileNotFound,
  FilePart,
} from '@kestack/connect-host-contract';
import type {
  LinkAsked,
  LinkGiven,
  PluginStatus,
} from '@kestack/connect-plugin-contract/shared';

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly listing: (account: string) => Stream.Stream<Listing>;
    readonly refresh: (account: string) => Effect.Effect<void, Refused>;
    readonly awaitComputer: (account: string) => Effect.Effect<never>;
    readonly change: (
      account: string,
      change: Change,
    ) => Effect.Effect<void, Refused>;
    readonly releases: (
      account: string,
    ) => Stream.Stream<ReadonlyArray<Release>>;
    readonly call: (
      at: PluginAt,
      asked: CallAsked,
    ) => Effect.Effect<Encoded, CallFailed | Refused>;
    readonly stream: (
      at: PluginAt,
      asked: CallAsked,
    ) => Stream.Stream<Encoded, CallFailed | Refused>;
    readonly readFile: (
      at: PluginAt,
      asked: FileAsked,
    ) => Stream.Stream<FilePart, FileNotFound | Refused>;
    readonly fileLink: (
      at: PluginAt,
      asked: LinkAsked,
    ) => Effect.Effect<LinkGiven, FileNotFound | Refused>;
    readonly bundle: (at: PluginAt) => Effect.Effect<Bundle, Refused>;
    readonly bundleFile: (
      at: PluginAt,
      file: BundleFile,
    ) => Effect.Effect<Uint8Array, Refused>;
    readonly bundleSource: (at: PluginAt) => Effect.Effect<Source, Refused>;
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

export interface Behind {
  readonly cli: string | null;
  readonly plugins: ReadonlyArray<string>;
  readonly required: boolean;
  readonly requiredPlugins: ReadonlyArray<string>;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly kind: Kind | null;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly behind?: Behind;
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

export interface PluginAt {
  readonly plugin: string;
  readonly account: string;
}

export interface Source {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}

interface OnComputer {
  readonly computer: string;
  readonly plugin: string;
}

export type Change =
  | ({ readonly _tag: 'TurnOn'; readonly runner: Runner } & OnComputer)
  | ({ readonly _tag: 'Install'; readonly runner: Runner } & OnComputer)
  | ({ readonly _tag: 'TurnOff' } & OnComputer)
  | ({ readonly _tag: 'Stop' } & OnComputer)
  | ({ readonly _tag: 'Start' } & OnComputer)
  | ({ readonly _tag: 'Reload' } & OnComputer)
  | {
      readonly _tag: 'Rename';
      readonly computer: string;
      readonly displayName: string | null;
    }
  | { readonly _tag: 'RemoveComputer'; readonly computer: string }
  | { readonly _tag: 'Update'; readonly computer: string }
  | { readonly _tag: 'RemovePlugin'; readonly plugin: string }
  | {
      readonly _tag: 'Reorder';
      readonly computers: ReadonlyArray<string>;
    };
