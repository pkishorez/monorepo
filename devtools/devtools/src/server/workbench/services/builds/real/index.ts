import { Effect, Layer, Option, RcMap, Semaphore } from 'effect';
import { Worktrees } from '../../worktrees/contract/index.js';
import { Builds } from '../contract/index.js';
import type { BuildAsked } from '../contract/index.js';
import { builtAt, forgetBuilt, hashOf, keepBuilt } from './built.js';

export const buildsLayer = Layer.effect(Builds)(
  Effect.gen(function* () {
    const { tree } = yield* Worktrees;
    const turnsCache = yield* RcMap.make({
      lookup: (_worktree: string) => Semaphore.make(1),
    });
    return Builds.of({
      inTurn: (worktree) => (build) =>
        RcMap.get(turnsCache, worktree).pipe(
          Effect.flatMap((turn) => turn.withPermit(build)),
          Effect.scoped,
        ) as typeof build,
      ifChanged:
        ({ worktree, app, from, rebuild }: BuildAsked) =>
        <E, R>(build: Effect.Effect<number, E, R>) =>
          Effect.gen(function* () {
            const now = Option.getOrNull(yield* Effect.option(tree(worktree)));
            const made = hashOf(from);
            const built = now === null ? {} : builtAt(worktree, now);
            const { [app]: last, ...others } = built;
            if (last === made && !rebuild) return 'Unchanged' as const;
            yield* Effect.sync(() =>
              now === null
                ? forgetBuilt(worktree)
                : keepBuilt(worktree, now, others),
            );
            const code = yield* build;
            if (code === 0 && now !== null)
              yield* Effect.sync(() =>
                keepBuilt(worktree, now, { ...others, [app]: made }),
              );
            return code;
          }),
      forget: (worktree) => Effect.sync(() => forgetBuilt(worktree)),
    });
  }),
);
