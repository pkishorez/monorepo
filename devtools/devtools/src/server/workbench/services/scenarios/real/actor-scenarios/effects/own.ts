import { Effect } from 'effect';
import { Browsers } from '../../../../browsers/contract/index.js';
import { Instances } from '../../../../instances/contract/index.js';

export const removeOwn = (scenario: string) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const { close } = yield* Browsers;
    yield* Effect.forEach(
      (yield* instances.browsers).filter((one) => one.scenario === scenario),
      ({ id }) => close(id),
      { concurrency: 'unbounded', discard: true },
    );
    yield* Effect.forEach(
      (yield* instances.list).filter((one) => one.scenario === scenario),
      ({ project, worktree, name }) =>
        instances.remove({ project, worktree, name }),
      { concurrency: 'unbounded', discard: true },
    );
  });
