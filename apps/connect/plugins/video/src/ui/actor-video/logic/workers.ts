import type { WorkersOf } from '@kestack/kabuki/types';
import { settlingOf, type VideoShape } from './shared/index.ts';

export const workers: WorkersOf<typeof VideoShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
};
