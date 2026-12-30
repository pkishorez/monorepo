import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Cause, Clock, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Stage } from '../../../../stage/contract/index.js';
import type { Pictures, Shown } from '../../../../stage/contract/index.js';
import type { Chosen, ScenariosShape } from '../shape.js';

type Self = SelfOf<typeof ScenariosShape>;

const emptied = (folder: string) =>
  Effect.sync(() => {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(dirname(dirname(folder)), '.gitignore'), '*\n');
  });

const copied = (shown: Shown, folder: string, depth: number) =>
  Effect.sync(() =>
    shown.pictures.map((picture, at) => {
      const file = `0-${depth}${at + 1}.png`;
      copyFileSync(join(shown.folder, picture.file), join(folder, file));
      return { ...picture, file };
    }),
  );

const inSteps = (self: Self, id: string) => ({
  began: (name: string) =>
    Effect.flatMap(Clock.currentTimeMillis, (now) =>
      self.send({ _tag: 'StepBegan', id, name, now }),
    ),
  ended: ({
    problem,
    pictures,
  }: {
    readonly problem: string | null;
    readonly pictures: Pictures;
  }) =>
    Effect.flatMap(Clock.currentTimeMillis, (now) =>
      self.send({ _tag: 'StepEnded', id, problem, pictures, now }),
    ),
});

const playOne = (self: Self, chosen: Chosen) =>
  Effect.gen(function* () {
    const { id, project, worktree, scenario, setups, isAlone, folder } = chosen;
    const at = { project, worktree };
    const stage = yield* Stage;
    const { began, ended } = inSteps(self, id);
    let given: string | null = null;
    yield* emptied(folder);
    for (const [depth, { name }] of setups.entries()) {
      yield* began(name);
      const held = yield* stage
        .hold({
          ...chosen,
          at,
          setups: setups.slice(0, depth + 1),
          onlyFor: isAlone ? scenario : null,
        })
        .pipe(
          Effect.tapError(({ message, shown }) =>
            Effect.flatMap(copied(shown, folder, depth), (pictures) =>
              ended({ problem: message, pictures }),
            ),
          ),
        );
      yield* ended({
        problem: null,
        pictures: yield* copied(held.shown, folder, depth),
      });
      given = held.given;
    }
    return yield* stage.play({ ...chosen, at, given, began, ended });
  }).pipe(
    Effect.scoped,
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.catchDefect((defect) =>
      Effect.succeed(Cause.pretty(Cause.die(defect))),
    ),
  );

export const play = (self: Self, id: string) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const chosen = state.active.find((one) => one.id === id);
    if (chosen === undefined) return;
    const problem = yield* playOne(self, chosen);
    yield* self.send({
      _tag: 'Ended',
      id,
      problem,
      now: yield* Clock.currentTimeMillis,
    });
  });

export const cleanUpAfter = (self: Self, play: string) =>
  Effect.gen(function* () {
    const { state, model } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const chosen = [...state.active, ...model.waiting].find(
      (one) => one.play === play,
    );
    if (chosen === undefined) return;
    yield* (yield* Stage).cleanUpAfter(chosen);
    yield* Effect.never;
  }).pipe(Effect.scoped);
