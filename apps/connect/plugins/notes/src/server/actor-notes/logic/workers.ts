import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { everyNote } from './operations.ts';
import type { NotesShape } from './shared/index.ts';

export const openingWorkers: WorkersOf<typeof NotesShape, 'Opening'> = {
  read: {
    run: (self) =>
      Effect.flatMap(everyNote, (notes) =>
        self.send({ _tag: 'Opened', notes }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
