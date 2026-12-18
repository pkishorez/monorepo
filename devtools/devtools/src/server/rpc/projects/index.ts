import { Effect } from 'effect';

import { ProjectsRpc } from '../../contracts/projects/index.js';
import {
  addWorktree,
  branchesOf,
  projectAt,
  removeWorktree,
  worktreesOf,
} from './git.js';
import { recentFile } from './recent.js';

export const projectsRpcLive = ({ recent }: { readonly recent: string }) =>
  ProjectsRpc.toLayer(
    Effect.gen(function* () {
      const projects = yield* recentFile(recent);
      return {
        Recent: () => projects.list,
        Open: ({ path }) =>
          Effect.tap(projectAt(path), (project) => projects.add(project.path)),
        Worktrees: ({ path }) => worktreesOf(path),
        Branches: ({ path }) => branchesOf(path),
        AddWorktree: ({ path, branch }) => addWorktree(path, branch),
        RemoveWorktree: ({ path, worktree }) => removeWorktree(path, worktree),
      };
    }),
  );
