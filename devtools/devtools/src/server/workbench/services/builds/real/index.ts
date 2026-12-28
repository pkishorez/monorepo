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
    const playedCache = new Map<string, string>();
    return Builds.of({
      inTurn: (worktree) => (build) =>
        RcMap.get(turnsCache, worktree).pipe(
          Effect.flatMap((turn) => turn.withPermit(build)),
          Effect.scoped,
        ) as typeof build,
      ifChanged:
        ({ worktree, app, from, rebuild, play }: BuildAsked) =>
        <E, R>(build: Effect.Effect<number, E, R>) =>
          Effect.gen(function* () {
            const made = hashOf(from);
            const place = `${worktree} ${app}`;
            const played = play === null ? null : `${play.since} ${made}`;
            if (played !== null && playedCache.get(place) === played)
              return 'Unchanged' as const;
            const keepPlayed = Effect.sync(() => {
              if (played !== null) playedCache.set(place, played);
            });
            const now = Option.getOrNull(yield* Effect.option(tree(worktree)));
            const wanted = play?.tree ?? now;
            const isBuilt =
              wanted !== null && builtAt(worktree, wanted)[app] === made;
            if (isBuilt && !rebuild)
              return yield* Effect.as(keepPlayed, 'Unchanged' as const);
            playedCache.delete(place);
            const { [app]: _, ...others } =
              now === null ? {} : builtAt(worktree, now);
            yield* Effect.sync(() =>
              now === null
                ? forgetBuilt(worktree)
                : keepBuilt(worktree, now, others),
            );
            const code = yield* build;
            if (code !== 0) return code;
            if (now !== null)
              yield* Effect.sync(() =>
                keepBuilt(worktree, now, { ...others, [app]: made }),
              );
            return yield* Effect.as(keepPlayed, code);
          }),
    });
  }),
);
