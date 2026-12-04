import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  isActive,
  type LibraryShape,
  records,
  settled,
} from './shared/index.ts';

export const openingWorkers: WorkersOf<typeof LibraryShape, 'Opening'> = {
  reopen: {
    run: (self) =>
      Effect.gen(function* () {
        const left = yield* records.all;
        for (const video of left.filter(isActive))
          yield* records.update(video.id, (now) => ({
            state: 'queued',
            steps: settled(now.steps),
          }));
        yield* self.send({ _tag: 'Opened' });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
