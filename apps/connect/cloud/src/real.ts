import { Layer } from 'effect';
import { accountsLayer } from './hub/services/accounts/real/index.ts';
import { agentsLayer } from './hub/services/agents/real/index.ts';
import { cloudLayer } from './hub/services/cloud/real/index.ts';
import { databasesLayer } from './hub/services/databases/real/index.ts';
import { framesLayer } from './hub/services/frames/real/index.ts';
import { networkLayer } from './hub/services/network/real/index.ts';
import { pagesLayer } from './hub/services/pages/real/index.ts';
import { phoneLayerReal } from './hub/services/phone/real/index.ts';
import { placeLayer } from './hub/services/place/real/index.ts';
import { signInsLayer } from './hub/services/sign-ins/real/index.ts';
import { storageLayer } from './hub/services/storage/real/index.ts';
import { versionsLayer } from './hub/services/versions/real/index.ts';

export { PwaReport } from './hub/services/versions/real/index.ts';

export const layer = Layer.mergeAll(
  versionsLayer,
  storageLayer,
  framesLayer,
).pipe(
  Layer.provideMerge(Layer.merge(agentsLayer, cloudLayer)),
  Layer.provideMerge(pagesLayer),
  Layer.provideMerge(phoneLayerReal),
  Layer.provideMerge(networkLayer),
  Layer.provideMerge(signInsLayer),
  Layer.provideMerge(accountsLayer),
  Layer.provideMerge(databasesLayer),
  Layer.provideMerge(placeLayer),
);
