import { Effect } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { codeAt, plainly } from '../../../logic/shared/index.ts';
import {
  groupByOf,
  groupsOf,
  listingSettledOf,
  rowsOf,
  undoingOf,
  type SessionsShape,
} from './shared/index.ts';

const UNDO_FOR = '6 seconds';

const firstOf = (data: InstanceOf<typeof SessionsShape>) => {
  const row = groupsOf(rowsOf(data), groupByOf(data))[0]?.rows[0];
  return row === undefined ? null : { key: row.key, session: row.id };
};

export const workers: WorkersOf<typeof SessionsShape> = {
  openFirst: {
    while: (self) => self.props.atRoot && firstOf(self) !== null,
    run: (self) =>
      Effect.flatMap(self.get, (now) => {
        const first = firstOf(now);
        return first === null
          ? Effect.void
          : self.send({ _tag: 'FirstFound', ...first });
      }),
  },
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
