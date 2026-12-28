import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  InstanceRefused,
  NotAProject,
  Worktree,
} from '../../../rpc/workbench/contract/index.js';

export class Worktrees extends Context.Service<Worktrees, WorktreesCalls>()(
  'Workbench/server/Worktrees',
) {}

export interface WorktreesCalls {
  readonly list: (folder: string) => Effect.Effect<Repository, NotAProject>;
  readonly tree: (worktree: string) => Effect.Effect<string, InstanceRefused>;
}

export interface Repository {
  readonly path: string;
  readonly worktrees: ReadonlyArray<Worktree>;
}
