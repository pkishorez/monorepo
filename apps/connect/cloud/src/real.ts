import { Layer } from 'effect';
import { accountsLayer } from './services/accounts/real/index.ts';
import { computersLayer } from './services/computers/real/index.ts';
import { databasesLayer } from './services/databases/real/index.ts';
import { networkLayer } from './services/network/real/index.ts';

export const layer = Layer.mergeAll(networkLayer, computersLayer).pipe(
  Layer.provideMerge(accountsLayer),
  Layer.provideMerge(databasesLayer),
);
