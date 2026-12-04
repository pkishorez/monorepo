import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  isSettled,
  needsFlush,
  type NoteEditorShape,
  waitKeys,
} from './shared/index.ts';

const SAVE_AFTER = '600 millis';

export const workers: WorkersOf<typeof NoteEditorShape> = {
  wait: {
    each: waitKeys,
    run: (self) =>
      Effect.sleep(SAVE_AFTER).pipe(
        Effect.andThen(self.send({ _tag: 'TypingPaused' })),
      ),
  },
  flush: {
    while: needsFlush,
    run: (self) => self.send({ _tag: 'NoteLeft' }),
  },
  settle: {
    while: isSettled,
    run: (self) => self.send({ _tag: 'Settled' }),
  },
};
