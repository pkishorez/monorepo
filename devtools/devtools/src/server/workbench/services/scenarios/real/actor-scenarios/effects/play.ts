import { join } from 'node:path';
import { Cause, Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Addresses } from '../../../../addresses/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';
import { Player } from '../../../../player/contract/index.js';
import type { ScenariosShape } from '../shape.js';
import { answer } from './answer.js';

type Self = SelfOf<typeof ScenariosShape>;

const LONGEST_SCENARIO = '20 minutes';

export const play = (self: Self) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const { chosen, copy } = state;
    const at = { project: chosen.project, worktree: copy };
    const problem = yield* Effect.gen(function* () {
      const { certificate } = yield* Addresses;
      return yield* (yield* Player).play({
        file: join(chosen.copy, chosen.file),
        folder: chosen.copy,
        pictures: chosen.folder,
        log: join(chosen.folder, 'log'),
        certificate: yield* certificate,
        answer: answer(self, at),
      });
    }).pipe(
      Effect.timeoutOrElse({
        duration: LONGEST_SCENARIO,
        orElse: () =>
          Effect.succeed(`It took longer than ${LONGEST_SCENARIO}.`),
      }),
      Effect.catchDefect((defect) =>
        Effect.succeed(Cause.pretty(Cause.die(defect))),
      ),
    );
    if (problem === null)
      yield* Effect.ignore(
        (yield* Instances).stop({ ...at, what: { _tag: 'All' } }),
      );
    yield* self.send({
      _tag: 'Ended',
      problem,
      now: yield* Clock.currentTimeMillis,
    });
  });
