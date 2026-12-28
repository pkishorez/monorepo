import { join } from 'node:path';
import { Cause, Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Addresses } from '../../../../addresses/contract/index.js';
import { Browsers } from '../../../../browsers/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';
import { Player } from '../../../../player/contract/index.js';
import type { ScenariosShape } from '../shape.js';
import { answer } from './answer.js';

type Self = SelfOf<typeof ScenariosShape>;

const LONGEST_SCENARIO = '20 minutes';

export const play = (self: Self, id: string) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const { batch, runs } = state;
    const chosen = batch.chosen.find((one) => one.id === id);
    const copy = runs.find((one) => one.id === id)?.copy;
    if (chosen === undefined || copy === null || copy === undefined) return;
    const at = { project: chosen.project, worktree: copy };
    const opened: Array<string> = [];
    const problem = yield* Effect.gen(function* () {
      const { certificate } = yield* Addresses;
      return yield* (yield* Player).play({
        file: join(chosen.copy, chosen.file),
        folder: chosen.copy,
        pictures: chosen.folder,
        log: join(chosen.folder, 'log'),
        certificate: yield* certificate,
        answer: answer(self, {
          id,
          at,
          together: batch.together,
          onOpened: (browser) => opened.push(browser),
        }),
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
      yield* batch.together
        ? Effect.forEach(opened, (yield* Browsers).close, {
            concurrency: 'unbounded',
          })
        : Effect.ignore(
            (yield* Instances).stop({ ...at, what: { _tag: 'All' } }),
          );
    yield* self.send({
      _tag: 'Ended',
      id,
      problem,
      now: yield* Clock.currentTimeMillis,
    });
  });
