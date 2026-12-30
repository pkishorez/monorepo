import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer, RcMap } from 'effect';
import type { Scope } from 'effect';
import { Addresses } from '../../addresses/contract/index.js';
import type { Browsers } from '../../browsers/contract/index.js';
import type { Instances } from '../../instances/contract/index.js';
import { Player } from '../../player/contract/index.js';
import type { Part } from '../../player/contract/index.js';
import { SetupFailed, Stage } from '../contract/index.js';
import type { Held, SetupAsked, Shown, StageAsked } from '../contract/index.js';
import { answer } from './answer.js';
import { cleanUp, closeOwnBrowsers } from './own.js';

const HELD_BETWEEN_SCENARIOS = '15 seconds';

const LONGEST = '20 minutes';

type Asked = Omit<StageAsked, 'scenario'>;

const emptied = (folder: string) =>
  Effect.sync(() => {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
  });

const playPart = (asked: Asked, part: Part) =>
  Effect.gen(function* () {
    const { path, file, folder, given } = asked;
    yield* Effect.sync(() => writeFileSync(join(folder, 'log'), ''));
    const { certificate } = yield* Addresses;
    return yield* (yield* Player).play({
      file: join(path, file),
      part,
      given,
      pictures: folder,
      log: join(folder, 'log'),
      certificate: yield* certificate,
      answer: answer(asked),
    });
  }).pipe(
    Effect.timeoutOrElse({
      duration: LONGEST,
      orElse: () =>
        Effect.succeed({
          problem: `It took longer than ${LONGEST}.`,
          given: null,
        }),
    }),
  );

const make = Effect.gen(function* () {
  const services = yield* Effect.context<
    Addresses | Browsers | Instances | Player
  >();

  const play = (asked: Asked, part: Part) =>
    playPart(asked, part).pipe(
      Effect.catch(({ message }) =>
        Effect.succeed({ problem: message, given: null }),
      ),
      Effect.provideContext(services),
    );

  const cleanUpWhenDone = (holder: string, keepOpen: boolean) =>
    Effect.addFinalizer(() =>
      Effect.provideContext(cleanUp({ holder, keepOpen }), services),
    );

  const setUp = (
    asked: SetupAsked,
  ): Effect.Effect<Held, SetupFailed, Scope.Scope> =>
    Effect.gen(function* () {
      const { setups, onlyFor, at, since, path, keepOpen } = asked;
      const last = setups.at(-1);
      const before =
        setups.length > 1
          ? (yield* hold({ ...asked, setups: setups.slice(0, -1) })).given
          : null;
      const name = [...setups.map(({ id }) => id), onlyFor ?? 'shared'].join(
        '.',
      );
      const folder = join(path, '.workbench', 'setups', name);
      const id = `${at.project}/${at.worktree}/${name}.${since.toString(36)}`;
      let shown: Shown = { folder, pictures: [] };
      yield* emptied(folder);
      yield* cleanUpWhenDone(id, keepOpen);
      const { problem, given } = yield* play(
        {
          ...asked,
          id,
          folder,
          given: before,
          began: () => Effect.void,
          ended: ({ pictures }) =>
            Effect.sync(() => {
              shown = { folder, pictures };
            }),
        },
        { _tag: 'Setup', id: last?.id ?? '' },
      );
      if (problem !== null)
        return yield* new SetupFailed({ message: problem, shown });
      yield* Effect.provideContext(closeOwnBrowsers(id), services);
      return { given, shown };
    });

  const setups = yield* RcMap.make({
    idleTimeToLive: HELD_BETWEEN_SCENARIOS,
    lookup: setUp,
  });

  const endSetups = (play: string) =>
    Effect.flatMap(RcMap.keys(setups), (keys) =>
      Effect.forEach(
        [...keys].filter((asked) => asked.play === play),
        (asked) => RcMap.invalidate(setups, asked),
        { discard: true },
      ),
    ).pipe(Effect.ignore);

  const hold = ({
    at: { project, worktree },
    path,
    file,
    since,
    tree,
    rebuild,
    setups: wanted,
    onlyFor,
    play,
    keepOpen,
  }: SetupAsked): Effect.Effect<Held, SetupFailed, Scope.Scope> =>
    RcMap.get(setups, {
      at: { project, worktree },
      path,
      file,
      since,
      tree,
      rebuild,
      setups: wanted.map(({ id, name }) => ({ id, name })),
      onlyFor,
      play,
      keepOpen,
    });

  return Stage.of({
    hold,
    play: ({ scenario, ...asked }) =>
      Effect.gen(function* () {
        yield* cleanUpWhenDone(asked.id, asked.keepOpen);
        const { problem } = yield* play(asked, {
          _tag: 'Scenario',
          id: scenario,
        });
        return problem;
      }).pipe(Effect.scoped),
    cleanUpAfter: ({ play, keepOpen }) =>
      Effect.andThen(
        cleanUpWhenDone(play, keepOpen),
        Effect.addFinalizer(() => endSetups(play)),
      ),
  });
});

export const stageLayer = Layer.effect(Stage)(make);
