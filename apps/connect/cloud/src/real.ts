import { Layer } from 'effect';
import { accountsLayer } from './services/accounts/real/index.ts';
import { databasesLayer } from './services/databases/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';

export const layer = Layer.mergeAll(accountsLayer, networkLayer).pipe(
  Layer.provideMerge(databasesLayer),
);
