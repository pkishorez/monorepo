import { Layer } from 'effect';
import { accountsLayer } from './services/accounts/real/index.ts';
import { computersLayer } from './services/computers/real/index.ts';
import { databasesLayer } from './services/databases/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';
import { pagesLayer } from './services/pages/real/index.ts';
import { tabsLayer } from './services/tabs/real/index.ts';
import { versionsLayer } from './services/versions/real/index.ts';

export { PwaReport } from './services/versions/real/index.ts';

export const layer = Layer.mergeAll(
  networkLayer,
  computersLayer,
  pagesLayer,
  tabsLayer,
  versionsLayer,
).pipe(Layer.provideMerge(accountsLayer), Layer.provideMerge(databasesLayer));
