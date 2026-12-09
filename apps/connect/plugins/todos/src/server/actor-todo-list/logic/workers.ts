import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { everyTodo } from './operations.ts';
import type { TodoListShape } from './shared/index.ts';

export const openingWorkers: WorkersOf<typeof TodoListShape, 'Opening'> = {
  open: {
    run: (self) =>
      Effect.flatMap(everyTodo, (todos) =>
        self.send({ _tag: 'Opened', todos }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
