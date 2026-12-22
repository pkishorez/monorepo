import { Effect, Layer, RcMap, Semaphore } from 'effect';
import { Builds } from '../contract/index.js';

export const buildsLayer = Layer.effect(Builds)(
  Effect.map(
    RcMap.make({ lookup: (_worktree: string) => Semaphore.make(1) }),
    (turnsCache) => ({
      inTurn: (worktree) => (build) =>
        RcMap.get(turnsCache, worktree).pipe(
          Effect.flatMap((turn) => turn.withPermit(build)),
          Effect.scoped,
        ) as typeof build,
    }),
  ),
);
