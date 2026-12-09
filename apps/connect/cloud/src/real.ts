import { Layer } from 'effect';
import { accountsLayer } from './services/accounts/real/index.ts';
import { computersLayer } from './services/computers/real/index.ts';
import { databasesLayer } from './services/databases/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';
import { pagesLayer } from './services/pages/real/index.ts';
import { tabsLayer } from './services/tabs/real/index.ts';

export const layer = Layer.mergeAll(
  networkLayer,
  computersLayer,
  pagesLayer,
  tabsLayer,
).pipe(Layer.provideMerge(accountsLayer), Layer.provideMerge(databasesLayer));
