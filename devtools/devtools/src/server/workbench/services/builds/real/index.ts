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
    const inTurn =
      (worktree: string) =>
      <A, E, R>(build: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
        RcMap.get(turnsCache, worktree).pipe(
          Effect.flatMap((turn) => turn.withPermit(build)),
          Effect.scoped,
        ) as Effect.Effect<A, E, R>;
    const isAlreadyBuilt = (
      { worktree, app, rebuild, play }: BuildAsked,
      made: string,
    ) => {
      const place = `${worktree} ${app}`;
      const played = play === null ? null : `${play.since} ${made}`;
      if (played !== null && playedCache.get(place) === played) return true;
      if (
        !rebuild &&
        play?.tree !== null &&
        play?.tree !== undefined &&
        builtAt(worktree, play.tree)[app] === made
      ) {
        if (played !== null) playedCache.set(place, played);
        return true;
      }
      return false;
    };
    return Builds.of({
      inTurn,
      ifChanged:
        (asked: BuildAsked) =>
        <E, R>(build: Effect.Effect<number, E, R>) =>
          Effect.suspend(() => {
            const { worktree, app, from, rebuild, play } = asked;
            const made = hashOf(from);
            if (isAlreadyBuilt(asked, made))
              return Effect.succeed('Unchanged' as const);
            return inTurn(`${worktree} ${app}`)(
              Effect.gen(function* () {
                if (isAlreadyBuilt(asked, made)) return 'Unchanged' as const;
                const place = `${worktree} ${app}`;
                const played = play === null ? null : `${play.since} ${made}`;
                const keepPlayed = Effect.sync(() => {
                  if (played !== null) playedCache.set(place, played);
                });
                const now = Option.getOrNull(
                  yield* Effect.option(tree(worktree)),
                );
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
                    keepBuilt(worktree, now, {
                      ...builtAt(worktree, now),
                      [app]: made,
                    }),
                  );
                return yield* Effect.as(keepPlayed, code);
              }),
            );
          }),
    });
  }),
);
