import { browserTransport, silentTransport } from './bus.js';
import type { Transport } from './bus.js';
import { browserLocks, inProcessLocks, webLocks } from './locks.js';
import type { Locks } from './locks.js';

export { memoryTransport } from './bus.js';
export { inProcessLocks, webLocks } from './locks.js';

export const tabsFor = (multiTab: boolean): Tabs => {
  if (!multiTab) return { locks: inProcessLocks(), transport: silentTransport };
  const manager = browserLocks();
  return {
    locks: manager === undefined ? inProcessLocks() : webLocks(manager),
    transport: browserTransport() ?? silentTransport,
  };
};

export type { Transport } from './bus.js';
export type { LockManagerLike, LockMode, Locks } from './locks.js';

export interface Tabs {
  readonly locks: Locks;
  readonly transport: Transport;
}
