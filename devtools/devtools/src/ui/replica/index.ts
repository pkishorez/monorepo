import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import { KnownFakeAppsSchema } from '../../server/rpc/contract/index.js';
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

export const replicaLayer = Layer.mergeAll(KnownFakeApps.layer, OpenTabs.layer);
