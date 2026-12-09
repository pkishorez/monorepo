import type { StdTableService } from '@kestack/std-toolkit/db';

export { BucketFailed, fromR2, memoryBucket } from './bucket.js';
export { ConnectionRecord } from './connection.js';
export { OwnPluginRecord, OwnVersion } from './own-plugin.js';
export {
  cloudPackages,
  OWN_PREFIX,
  ownPrefix,
  packageKey,
  PACKAGES_PREFIX,
} from './packages.js';
export { cloudTable } from './table.js';

export type { Bucket, BucketObject, BucketPage, R2Like } from './bucket.js';
export type { CloudPackages, Published } from './packages.js';
export type { OwnVersion as OwnVersionValue } from './own-plugin.js';
export type CloudTable = StdTableService<'connections'>;
