import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  Project,
  ProjectRefused,
  Worktree,
} from '../../../../server/contracts/projects/index.js';

export class Projects extends Context.Service<Projects, ProjectsService>()(
  'Devtools/service/Projects',
) {}

export interface ProjectsService {
  readonly recent: Effect.Effect<ReadonlyArray<Project>>;
  readonly open: (path: string) => Effect.Effect<Project, ProjectRefused>;
  readonly worktrees: (
    path: string,
  ) => Effect.Effect<ReadonlyArray<Worktree>, ProjectRefused>;
  readonly branches: (
    path: string,
  ) => Effect.Effect<ReadonlyArray<string>, ProjectRefused>;
  readonly addWorktree: (
    path: string,
    branch: string,
  ) => Effect.Effect<Worktree, ProjectRefused>;
  readonly removeWorktree: (
    path: string,
    worktree: string,
  ) => Effect.Effect<void, ProjectRefused>;
}

export type { Project, Worktree };
