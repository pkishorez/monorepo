import { Actor } from '@kestack/kabuki';
import { Copy } from './children/actor-copy/index.js';
import {
  begunOf,
  copyKeysOf,
  init,
  KeeperShape,
  scanning,
  scanningWorkers,
  sweeping,
  sweepingWorkers,
  updates,
  workers,
} from './logic/index.js';

export const Keeper = KeeperShape.build({
  init,
  on: updates,
  workers,
  children: {
    copies: Actor.child(Copy, {
      each: copyKeysOf,
      input: (self, key) => ({ key, begun: begunOf(self, key) }),
      props: ({ model }) => ({ online: model.online }),
    }),
  },
  states: {
    Scanning: { on: scanning, workers: scanningWorkers },
    Sweeping: { on: sweeping, workers: sweepingWorkers },
  },
});
