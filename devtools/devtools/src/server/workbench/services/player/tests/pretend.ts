import { basename, dirname } from 'node:path';
import { Effect, Layer } from 'effect';
import { scenario } from '@kestack/workbench/scenario';
import type { Run, Scenario } from '@kestack/workbench/scenario';
import type { PlayAsked } from '../contract/index.js';
import { Player } from '../contract/index.js';

type Scripts = Readonly<Record<string, (run: Run) => Promise<void>>>;

const ALL = { id: 'all', name: 'All', about: 'Every one.' };

export const pretendPlayer = () => {
  const folders = new Map<string, ReadonlyMap<string, Scenario>>();
  const scenariosIn = (file: string) =>
    folders.get(basename(dirname(file))) ?? new Map<string, Scenario>();

  const layer = Layer.succeed(Player)({
    list: (file) =>
      Effect.sync(() =>
        [...scenariosIn(file)].map(([id, { name }]) => ({
          id,
          name,
          section: ALL,
        })),
      ),
    play: <R>({ file, scenario: id, pictures, answer }: PlayAsked<R>) =>
      Effect.gen(function* () {
        const context = yield* Effect.context<R>();
        const found = scenariosIn(file).get(id);
        if (found === undefined) return `There is no Scenario ${id}.`;
        return yield* Effect.promise(() =>
          found
            .playOn({
              pictures,
              ask: (call) =>
                Effect.runPromiseWith(context)(answer(call)) as Promise<never>,
              join: () => Promise.reject(new Error('It has no real browser.')),
            })
            .then(
              () => null,
              ({ message }: Error) => message,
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
            scenario(id, script),
          ]),
        ),
      );
    },
  };
};
