import { Context } from 'effect';
import type { Effect } from 'effect';

export class Builds extends Context.Service<Builds, BuildsCalls>()(
  'Workbench/server/Builds',
) {}

export interface BuildsCalls {
  readonly inTurn: (
    worktree: string,
  ) => <A, E, R>(build: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;
  readonly ifChanged: (
    asked: BuildAsked,
  ) => <E, R>(
    build: Effect.Effect<number, E, R>,
  ) => Effect.Effect<number | 'Unchanged', E, R>;
}

export interface BuildAsked {
  readonly worktree: string;
  readonly app: string;
  readonly from: string;
  readonly rebuild: boolean;
  readonly play: Play | null;
}

export interface Play {
  readonly since: number;
  readonly tree: string | null;
}
