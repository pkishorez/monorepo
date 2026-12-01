import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { codeAt, plainly } from '../../../logic/shared/index.ts';
import {
  listingSettledOf,
  undoingOf,
  type SessionsShape,
} from './shared/index.ts';

const UNDO_FOR = '6 seconds';

export const workers: WorkersOf<typeof SessionsShape> = {
  settled: {
    each: listingSettledOf,
    run: (self, key) =>
      Effect.gen(function* () {
        const code = yield* codeAt(key);
        const found = yield* code.SettledSessions({ before: null });
        yield* self.send({
          _tag: 'SettledListed',
          key,
          rows: found.map(({ value }) => ({
            id: value.id,
            project: value.project,
            title: value.title,
            state: value.state,
            needsYou: value.needsYou,
            settledAt: value.settledAt ?? value.activeAt,
          })),
        });
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({
            _tag: 'SettledUnlisted',
            key,
            why: plainly(error).message,
          }),
        ),
      ),
  },
  undo: {
    each: undoingOf,
    run: (self, session) =>
      Effect.sleep(UNDO_FOR).pipe(
        Effect.andThen(self.send({ _tag: 'UndoExpired', session })),
      ),
  },
};
