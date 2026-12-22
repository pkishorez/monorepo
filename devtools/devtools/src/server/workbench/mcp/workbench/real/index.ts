import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import type { Project } from '../../../rpc/workbench/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';

const printed = ({ id, path, worktrees, problem }: Project) =>
  [
    `${id}  ${path}${problem === null ? '' : `  [unreadable: ${problem}]`}`,
    ...worktrees.map(
      (worktree) =>
        `  ${worktree.name}  ${worktree.path}${worktree.hasWorkbench ? '' : '  [no workbench.ts]'}`,
    ),
  ].join('\n');

export const handlers = WorkbenchTools.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    return {
      workbench_projects: () =>
        Effect.map(projects.list, (listed) =>
          listed.length === 0
            ? 'no project added: workbench_add_project adds one by any folder in it'
            : listed.map(printed).join('\n\n'),
        ),
      workbench_add_project: ({ folder }) =>
        Effect.map(projects.add(folder), printed),
    };
  }),
);

const text = (one: string) => [{ type: 'text' as const, text: one }];

export const workbenchTools = McpServer.toolkit(WorkbenchTools, {
  content: { workbench_projects: text, workbench_add_project: text },
}).pipe(Layer.provide(handlers));
