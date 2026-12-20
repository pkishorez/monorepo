import { Context, Data } from 'effect';
import type { Effect, Layer, Stream } from 'effect';
import type {
  KabukiSession,
  KabukiSessionSummary,
} from '@kestack/devtools-kabuki/devtools';
import type {
  FakeApp,
  FakeAppRefused,
  FolderList,
  FolderRefused,
  KeptFakeApp,
  KnownFakeApps,
  Package,
  Packages,
  Project,
  StartEvent,
  Where,
  Worktree,
  Worktrees,
} from '../../../../server/rpc/contract/index.js';

export class ServerUnreachable extends Data.TaggedError('ServerUnreachable')<{
  readonly message: string;
}> {}

export class DevtoolsServer extends Context.Service<
  DevtoolsServer,
  DevtoolsServerShape
>()('App/service/DevtoolsServer') {}

export interface DevtoolsServerShape {
  readonly openTabs: Stream.Stream<
    ReadonlyArray<KabukiSessionSummary>,
    ServerUnreachable
  >;
  readonly session: (name: string) => Layer.Layer<KabukiSession>;
  readonly fakeApps: Stream.Stream<KnownFakeApps, ServerUnreachable>;
  readonly startFakeApp: (
    folder: string,
    how?: { readonly again: boolean },
  ) => Stream.Stream<StartEvent, FakeAppRefused | ServerUnreachable>;
  readonly addFakeApp: (
    folder: string,
  ) => Effect.Effect<KeptFakeApp, FakeAppRefused | ServerUnreachable>;
  readonly removeFakeApp: (
    id: string,
  ) => Effect.Effect<void, ServerUnreachable>;
  readonly listFolders: (
    path: string,
  ) => Effect.Effect<FolderList, FolderRefused | ServerUnreachable>;
  readonly addProject: (
    folder: string,
  ) => Effect.Effect<Project, FolderRefused | ServerUnreachable>;
  readonly removeProject: (
    id: string,
  ) => Effect.Effect<void, ServerUnreachable>;
  readonly listWorktrees: (
    folder: string,
  ) => Effect.Effect<Worktrees, FolderRefused | ServerUnreachable>;
  readonly listPackages: (
    folder: string,
  ) => Effect.Effect<Packages, FolderRefused | ServerUnreachable>;
}

export type {
  FakeApp,
  FolderList,
  KeptFakeApp,
  KnownFakeApps,
  Package,
  Project,
  StartEvent,
  Where,
  Worktree,
};
