import { Layer } from 'effect';
import { accountsLayer } from './hub/services/accounts/real/index.ts';
import { cloudLayer } from './hub/services/cloud/real/index.ts';
import { databasesLayer } from './hub/services/databases/real/index.ts';
import { networkLayer } from './hub/services/network/real/index.ts';
import { pagesLayer } from './hub/services/pages/real/index.ts';
import { tabsLayer } from './hub/services/tabs/real/index.ts';
import { versionsLayer } from './hub/services/versions/real/index.ts';

export { PwaReport } from './hub/services/versions/real/index.ts';

export const layer = Layer.mergeAll(
  networkLayer,
  cloudLayer,
  pagesLayer,
  tabsLayer,
  versionsLayer,
).pipe(Layer.provideMerge(accountsLayer), Layer.provideMerge(databasesLayer));
