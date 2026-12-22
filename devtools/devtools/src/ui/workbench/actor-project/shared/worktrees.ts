import type {
  WorkbenchInstance,
  WorkbenchProject,
} from '../../replica/index.js';
import { summary } from './summary.js';
import type { Summary } from './summary.js';

export interface ListedWorktree {
  readonly id: string;
  readonly branch: string;
  readonly summary: Summary;
  readonly apps: string;
}

export const worktreesByState = (
  project: WorkbenchProject,
  instances: ReadonlyArray<WorkbenchInstance>,
) => {
  const listed = project.worktrees.map(({ id, branch }): ListedWorktree => {
    const active = instances.filter(
      (instance) =>
        instance.project === project.id &&
        instance.worktree === id &&
        instance.status !== 'Stopped',
    );
    return {
      id,
      branch,
      summary: summary(active),
      apps: [...new Set(active.map(({ app }) => app))].join(', '),
    };
  });
  return {
    running: listed.filter((worktree) => worktree.summary.tone !== 'idle'),
    notRunning: listed.filter((worktree) => worktree.summary.tone === 'idle'),
  };
};
