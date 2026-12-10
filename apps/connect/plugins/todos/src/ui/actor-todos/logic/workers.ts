import type { WorkersOf } from '@kestack/kabuki/types';
import { settlingOf, type TodosShape } from './shared/index.ts';

export const workers: WorkersOf<typeof TodosShape> = {
  settling: {
    each: settlingOf,
    run: (self, place) => self.send({ _tag: 'Settled', place }),
  },
};
