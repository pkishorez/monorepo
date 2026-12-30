import { basename, dirname } from 'node:path';
import { Effect, Layer } from 'effect';
import { scenario } from '@kestack/workbench/scenario';
import type { Run, Scenario } from '@kestack/workbench/scenario';
import type { PlayAsked } from '../contract/index.js';
import { Player } from '../contract/index.js';

type Scripts = Readonly<
  Record<string, Scenario | ((run: Run) => Promise<void>)>
>;

const ALL = { id: 'all', name: 'All', about: 'Every one.' };

export const pretendPlayer = () => {
  const folders = new Map<string, ReadonlyMap<string, Scenario>>();
  const scenariosIn = (file: string) =>
    folders.get(basename(dirname(file))) ?? new Map<string, Scenario>();

  const layer = Layer.succeed(Player)({
    list: (file) =>
      Effect.sync(() =>
        [...scenariosIn(file)].map(
          ([id, { name, about, setups, isAlone }]) => ({
            id,
            name,
            about,
            section: ALL,
            setups: setups.map(({ id, name }) => ({ id, name })),
            isAlone,
          }),
        ),
      ),
    play: <R>({ file, part, given, pictures, answer }: PlayAsked<R>) =>
      Effect.gen(function* () {
        const context = yield* Effect.context<R>();
        const all = scenariosIn(file);
        const found =
          part._tag === 'Scenario'
            ? all.get(part.id)
            : [...all.values()]
                .flatMap(({ setups }) => setups)
                .find(({ id }) => id === part.id);
        if (found === undefined)
          return { problem: `There is no ${part.id}.`, given: null };
        return yield* Effect.promise(() =>
          found
            .playOn(
              {
                pictures,
                ask: (call) =>
                  Effect.runPromiseWith(context)(
                    answer(call),
                  ) as Promise<never>,
                join: () =>
                  Promise.reject(new Error('It has no real browser.')),
              },
              given,
            )
            .then(
              (answer) => ({ problem: null, given: answer ?? null }),
              ({ message }: Error) => ({ problem: message, given: null }),
            ),
        );
      }),
  });

  return {
    layer,
    holds: (folder: string, scripts: Scripts) => {
      folders.set(
        folder,
        new Map(
          Object.entries(scripts).map(([id, script]) => [
            id,
            typeof script === 'function'
              ? scenario({ name: id, about: ALL.about }, script)
              : script,
          ]),
        ),
      );
    },
  };
};
