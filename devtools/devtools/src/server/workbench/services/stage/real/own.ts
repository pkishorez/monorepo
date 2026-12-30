import { Effect } from 'effect';
import { Browsers } from '../../browsers/contract/index.js';
import { Instances } from '../../instances/contract/index.js';
import type { LetGoAsked } from '../../instances/contract/index.js';

export const closeOwnBrowsers = (owner: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const { close } = yield* Browsers;
    yield* Effect.forEach(
      (yield* instances.browsers).filter((one) => one.scenario === owner),
      ({ id }) => close(id),
      { concurrency: 'unbounded', discard: true },
    );
  });

export const cleanUp = ({ holder, keepOpen }: LetGoAsked) =>
  Effect.gen(function* () {
    if (!keepOpen) yield* closeOwnBrowsers(holder);
    yield* (yield* Instances).letGo({ holder, keepOpen });
  });
