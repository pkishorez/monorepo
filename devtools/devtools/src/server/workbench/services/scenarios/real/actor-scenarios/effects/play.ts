import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Cause, Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Addresses } from '../../../../addresses/contract/index.js';
import { Player } from '../../../../player/contract/index.js';
import type { ScenariosShape } from '../shape.js';
import { answer } from './answer.js';
import { removeOwn } from './own.js';

type Self = SelfOf<typeof ScenariosShape>;

const LONGEST_SCENARIO = '20 minutes';

const emptied = (folder: string, log: string) =>
  Effect.sync(() => {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(dirname(dirname(folder)), '.gitignore'), '*\n');
    writeFileSync(log, '');
  });

export const play = (self: Self, id: string) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const { batch, runs } = state;
    const chosen = batch.chosen.find((one) => one.id === id);
    const since = runs.find((one) => one.id === id)?.startedAt;
    if (chosen === undefined || since === null || since === undefined) return;
    const { project, worktree, scenario, path, file, folder } = chosen;
    const log = join(folder, 'log');
    const problem = yield* Effect.gen(function* () {
      yield* emptied(folder, log);
      yield* removeOwn(id);
      const { certificate } = yield* Addresses;
      const found = yield* (yield* Player).play({
        file: join(path, file),
        scenario,
        pictures: folder,
        log,
        certificate: yield* certificate,
        answer: answer(self, {
          id,
          at: { project, worktree },
          since,
          rebuild: batch.rebuild,
        }),
      });
      if (found === null) yield* removeOwn(id);
      return found;
    }).pipe(
      Effect.timeoutOrElse({
        duration: LONGEST_SCENARIO,
        orElse: () =>
          Effect.succeed(`It took longer than ${LONGEST_SCENARIO}.`),
      }),
      Effect.catch(({ message }) => Effect.succeed(message)),
      Effect.catchDefect((defect) =>
        Effect.succeed(Cause.pretty(Cause.die(defect))),
      ),
    );
    yield* self.send({
      _tag: 'Ended',
      id,
      problem,
      now: yield* Clock.currentTimeMillis,
    });
  });
