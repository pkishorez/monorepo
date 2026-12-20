import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  FolderListSchema,
  KnownFakeAppsSchema,
  PackagesSchema,
  WorktreesSchema,
} from '../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../services/devtools-server/contract/index.js';

export const KnownFakeApps = Replica.single('known-fake-apps', {
  schema: KnownFakeAppsSchema,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof KnownFakeAppsSchema.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ fakeApps }) => fakeApps),
        ).pipe(Stream.map((known) => [known])),
    }),
});

const Open = Schema.Struct({ tabs: Schema.Array(KabukiSessionSummary) });

export const OpenTabs = Replica.single('open-tabs', {
  schema: Open,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof Open.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ openTabs }) => openTabs),
        ).pipe(Stream.map((tabs) => [{ tabs }])),
    }),
});

export const Folders = Replica.single('folders', {
  args: Schema.Struct({ path: Schema.String }),
  schema: FolderListSchema,
  persist: false,
  fetch: ({ path }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.listFolders(path)),
});

const Chosen = Schema.Struct({ folder: Schema.NullOr(Schema.String) });

export const Worktrees = Replica.single('worktrees', {
  args: Chosen,
  schema: WorktreesSchema,
  persist: false,
  fetch: ({ folder }) =>
    folder === null
      ? Effect.succeed({ worktrees: [] })
      : Effect.flatMap(DevtoolsServer, (server) =>
          server.listWorktrees(folder),
        ),
});

export const Packages = Replica.single('packages', {
  args: Chosen,
  schema: PackagesSchema,
  persist: false,
  fetch: ({ folder }) =>
    folder === null
      ? Effect.succeed({ packages: [] })
      : Effect.flatMap(DevtoolsServer, (server) => server.listPackages(folder)),
});

export const replicaLayer = Layer.mergeAll(
  KnownFakeApps.layer,
  OpenTabs.layer,
  Folders.layer,
  Worktrees.layer,
  Packages.layer,
);
