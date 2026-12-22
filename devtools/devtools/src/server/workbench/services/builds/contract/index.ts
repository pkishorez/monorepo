import { Context } from 'effect';
import type { Effect } from 'effect';

export class Builds extends Context.Service<Builds, BuildsCalls>()(
  'Workbench/server/Builds',
) {}

export interface BuildsCalls {
  readonly inTurn: (
    worktree: string,
  ) => <A, E, R>(build: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
}
