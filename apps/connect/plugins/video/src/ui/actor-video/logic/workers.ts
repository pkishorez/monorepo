import type { WorkersOf } from '@kestack/kabuki/types';
import { refreshingOf, settlingOf, type VideoShape } from './shared/index.ts';

export const workers: WorkersOf<typeof VideoShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
  refreshing: {
    each: refreshingOf,
    run: (self, stamp) => self.send({ _tag: 'Refreshed', stamp }),
  },
};
