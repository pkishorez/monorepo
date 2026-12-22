import type {
  WorkbenchInstance,
  WorkbenchProject,
} from '../../replica/index.js';
import { summary } from './summary.js';
import type { Summary } from './summary.js';

export interface ListedWorktree {
  readonly id: string;
  readonly name: string;
  readonly summary: Summary;
  readonly apps: string;
}

export const worktreesByState = (
  project: WorkbenchProject,
  instances: ReadonlyArray<WorkbenchInstance>,
) => {
  const listed = project.worktrees.map(({ id, name, hasWorkbench }) => {
    const active = instances.filter(
      (instance) =>
        instance.project === project.id &&
        instance.worktree === id &&
        instance.status !== 'Stopped',
    );
    return {
      id,
      name,
      hasWorkbench,
      summary: summary(active),
      apps: [...new Set(active.map(({ app }) => app.split('/').at(-1)))].join(
        ', ',
      ),
    };
  });
  const idle = listed.filter(({ summary: { tone } }) => tone === 'idle');
  return {
    running: listed.filter(({ summary: { tone } }) => tone !== 'idle'),
    notRunning: idle.filter(({ hasWorkbench }) => hasWorkbench),
    withoutWorkbench: idle.filter(({ hasWorkbench }) => !hasWorkbench),
  };
};
