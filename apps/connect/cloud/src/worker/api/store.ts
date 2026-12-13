import type { Effect } from 'effect';
import type {
  ComputerKind,
  ConnectionRemoved,
  ConnectionTaken,
  Report,
  ReportedPlugin,
  Runner,
  Statuses,
} from '@kestack/connect-protocol/heartbeat';
import type {
  ConnectionNotFound,
  PluginEntry,
  PluginNotFound,
  PluginTaken,
} from '@kestack/connect-protocol/hub';
import type {
  NotLocalName,
  SourceInvalid,
} from '@kestack/connect-protocol/package';

export interface Run {
  readonly plugin: string;
  readonly runner: Runner;
  readonly running: boolean;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly version: string;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
  readonly runs: ReadonlyArray<Run>;
  readonly rank: number | null;
}

export type Restart = (
  computer: Computer,
  plugin: string,
) => Effect.Effect<void, string>;

export type Nudge = (computers: ReadonlyArray<Computer>) => Effect.Effect<void>;

export interface ApiStore {
  readonly computers: {
    readonly report: (
      signer: { readonly userId: string; readonly signInId: string | null },
      report: Report,
    ) => Effect.Effect<Computer, ConnectionRemoved | ConnectionTaken>;
    readonly list: (userId: string) => Effect.Effect<ReadonlyArray<Computer>>;
    readonly find: (
      userId: string,
      id: string,
    ) => Effect.Effect<Computer | null>;
    readonly rename: (
      userId: string,
      id: string,
      displayName: string | null,
    ) => Effect.Effect<boolean>;
    readonly remove: (userId: string, id: string) => Effect.Effect<void>;
    readonly reorder: (
      userId: string,
      ids: ReadonlyArray<string>,
    ) => Effect.Effect<void>;
    readonly setRun: (
      userId: string,
      id: string,
      plugin: string,
      change: Partial<Omit<Run, 'plugin'>>,
    ) => Effect.Effect<boolean>;
  };
  readonly plugins: {
    readonly list: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
    readonly add: (
      userId: string,
      source: string,
      adding: {
        readonly reserved: ReadonlyArray<string>;
        readonly off: ReadonlyArray<string>;
      },
    ) => Effect.Effect<PluginEntry, SourceInvalid | PluginTaken | NotLocalName>;
    readonly install: (
      userId: string,
      name: string,
      others: ReadonlyArray<string>,
      placing: { readonly computer: string; readonly runner: Runner } | null,
    ) => Effect.Effect<PluginEntry, ConnectionNotFound | PluginNotFound>;
    readonly remove: (
      userId: string,
      name: string,
    ) => Effect.Effect<void, PluginNotFound>;
    readonly turnOn: (
      userId: string,
      name: string,
      computer: string,
      runner: Runner | null,
    ) => Effect.Effect<PluginEntry, ConnectionNotFound | PluginNotFound>;
    readonly turnOff: (
      userId: string,
      name: string,
      computer: string,
      every: ReadonlyArray<string>,
    ) => Effect.Effect<PluginEntry, PluginNotFound>;
  };
}
