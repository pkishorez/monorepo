import { Effect, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { FakeAppSchema } from '../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../services/devtools-server/contract/index.js';

const Running = Schema.Struct({ apps: Schema.Array(FakeAppSchema) });

export const RunningFakeApps = Replica.single('running-fake-apps', {
  schema: Running,
  persist: false,
  sync: () =>
    Sync.snapshot<typeof Running.Type, DevtoolsServer>({
      subscribe: () =>
        Stream.unwrap(
          Effect.map(DevtoolsServer, ({ fakeApps }) => fakeApps),
        ).pipe(Stream.map((apps) => [{ apps }])),
    }),
});
