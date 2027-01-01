import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  InstanceRefused,
  NotAProject,
  Project,
} from '../../../rpc/workbench/contract/index.js';

export class Projects extends Context.Service<Projects, ProjectsCalls>()(
  'Workbench/server/Projects',
) {}

export interface ProjectsCalls {
  readonly list: Effect.Effect<ReadonlyArray<Project>>;
  readonly add: (folder: string) => Effect.Effect<Project, NotAProject>;
  readonly remove: (id: string) => Effect.Effect<void>;
  readonly worktreeHolding: (
    folder: string,
  ) => Effect.Effect<HeldWorktree, InstanceRefused>;
}

export interface HeldWorktree {
  readonly project: string;
  readonly worktree: string;
  readonly path: string;
}
