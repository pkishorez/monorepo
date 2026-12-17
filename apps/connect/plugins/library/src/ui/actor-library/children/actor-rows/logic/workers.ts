import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { type RowsShape, seenOf } from './shared/index.ts';

export const workers: WorkersOf<typeof RowsShape> = {
  telling: {
    run: (self) =>
      Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
        Stream.map(seenOf),
        Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        Stream.runForEach((seen) => self.send({ _tag: 'Changed', ...seen })),
      ),
  },
};
