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
  CreatedToken,
  McpToken,
  OfficialPlugin,
  PluginEntry,
  PluginNotFound,
  PluginTaken,
} from '@kestack/connect-protocol/hub';
import type { SourceInvalid } from '@kestack/connect-protocol/package';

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
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
  readonly runs: ReadonlyArray<Run>;
}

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
    ) => Effect.Effect<
      PluginEntry,
      SourceInvalid | PluginTaken | OfficialPlugin
    >;
    readonly remove: (
      userId: string,
      name: string,
    ) => Effect.Effect<void, PluginNotFound | OfficialPlugin>;
    readonly turn: (
      userId: string,
      name: string,
      computer: string,
      on: boolean,
    ) => Effect.Effect<void, PluginNotFound>;
  };
  readonly tokens: {
    readonly list: (userId: string) => Effect.Effect<ReadonlyArray<McpToken>>;
    readonly create: (
      userId: string,
      name: string,
    ) => Effect.Effect<CreatedToken>;
    readonly revoke: (userId: string, id: string) => Effect.Effect<void>;
  };
}
