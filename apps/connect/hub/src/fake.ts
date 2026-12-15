import { Duration, Effect, Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { RetryAfter } from '@kestack/replica-toolkit';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { stories } from './actor-device/stories/index.ts';
import { replicaLayer } from './replica/index.ts';
import { accounts } from './services/accounts/fake/index.ts';
import { agents } from './services/agents/fake/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { databasesLayer } from './services/databases/fake/index.ts';
import { frames } from './services/frames/fake/index.ts';
import { network } from './services/network/fake/index.ts';
import { pages } from './services/pages/fake/index.ts';
import { phone } from './services/phone/fake/index.ts';
import { storage } from './services/storage/fake/index.ts';
import { versions } from './services/versions/fake/index.ts';

const replicaStorage = Layer.unwrap(
  Effect.map(FakeWorld.Playing, (playing) =>
    playing
      ? Layer.merge(
          ReplicaMemory.layer(),
          Layer.succeed(RetryAfter, Duration.millis(10)),
        )
      : ReplicaIdb.layer({ prefix: 'connect-fake' }),
  ),
);

const services = FakeWorld.make(
  [accounts, network, cloud, pages, versions, storage, phone, frames, agents],
  { stories },
);

export const world = {
  ...services,
  layer: replicaLayer.pipe(
    Layer.provideMerge(services.layer),
    Layer.provideMerge(Layer.merge(databasesLayer, replicaStorage)),
  ),
};
