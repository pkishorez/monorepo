import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  NotAProject,
  Project,
  Worktree,
} from '../../../rpc/workbench/contract/index.js';

export class Projects extends Context.Service<Projects, ProjectsCalls>()(
  'Workbench/server/Projects',
) {}

export interface ProjectsCalls {
  readonly list: Effect.Effect<ReadonlyArray<Project>>;
  readonly add: (folder: string) => Effect.Effect<Project, NotAProject>;
  readonly listWorktrees: (
    project: string,
  ) => Effect.Effect<ReadonlyArray<Worktree>, NotAProject>;
}
