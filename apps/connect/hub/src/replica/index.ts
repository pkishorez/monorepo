import { Layer } from 'effect';
import { AskedKeys, AskedModels, AskedProviders } from './asked.ts';
import { Accepted, LastTab } from './choices.ts';
import { AccountListing } from './listing.ts';

export { AskedKeys, AskedModels, AskedProviders, Unreached } from './asked.ts';
export { Accepted, LastTab } from './choices.ts';
export { AccountGroup, accountsOf, RootGroup } from './groups.ts';
export {
  AccountListing,
  Computer,
  ComputerPlugin,
  Plugin,
  Runner,
} from './listing.ts';

export const replicaLayer = Layer.mergeAll(
  AccountListing.layer,
  LastTab.layer,
  Accepted.layer,
  AskedProviders.layer,
  AskedModels.layer,
  AskedKeys.layer,
);
