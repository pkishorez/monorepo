import { Layer } from 'effect';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { replicaLayer } from './replica/index.ts';
import { accountsLayer } from './services/accounts/real/index.ts';
import { agentsLayer } from './services/agents/real/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { databasesLayer } from './services/databases/real/index.ts';
import { framesLayer } from './services/frames/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';
import { pagesLayer } from './services/pages/real/index.ts';
import { phoneLayerReal } from './services/phone/real/index.ts';
import { placeLayer } from './services/place/real/index.ts';
import { signInsLayer } from './services/sign-ins/real/index.ts';
import { storageLayer } from './services/storage/real/index.ts';
import { versionsLayer } from './services/versions/real/index.ts';

export { PwaReport } from './services/versions/real/index.ts';

export const layer = Layer.mergeAll(
  replicaLayer,
  versionsLayer,
  storageLayer,
  framesLayer,
).pipe(
  Layer.provideMerge(pagesLayer),
  Layer.provideMerge(Layer.merge(agentsLayer, cloudLayer)),
  Layer.provideMerge(phoneLayerReal),
  Layer.provideMerge(networkLayer),
  Layer.provideMerge(signInsLayer),
  Layer.provideMerge(accountsLayer),
  Layer.provideMerge(databasesLayer),
  Layer.provideMerge(placeLayer),
  Layer.provideMerge(ReplicaIdb.layer({ prefix: 'connect' })),
);
