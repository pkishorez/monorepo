import { background } from './services/background/fake/index.ts';
import { database } from './services/database/fake/index.ts';
import { downloads } from './services/downloads/fake/index.ts';
import { folder } from './services/folder/fake/index.ts';
import { network } from './services/network/fake/index.ts';
import { singleInstance } from './services/single-instance/fake/index.ts';

export { downloads };
export { Network } from './services/network/fake/index.ts';
export { processes } from './services/processes/fake/index.ts';

export const cliPlatform = [
  network,
  folder,
  downloads,
  database,
  background,
  singleInstance,
] as const;
