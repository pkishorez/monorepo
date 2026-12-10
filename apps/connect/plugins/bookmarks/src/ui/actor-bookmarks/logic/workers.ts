import type { WorkersOf } from '@kestack/kabuki/types';
import { type BookmarksShape, settlingOf } from './shared/index.ts';

export const workers: WorkersOf<typeof BookmarksShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
};
