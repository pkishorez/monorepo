import { Layer } from 'effect';
import {
  RetiredDeployGuard,
  RetiredSnapshotGuard,
  retiredGuardProviders,
} from './retired-guards.js';

export const AlchemyMigrations = {
  resources: [RetiredDeployGuard, RetiredSnapshotGuard],
  providers: () => Layer.mergeAll(retiredGuardProviders()),
} as const;
