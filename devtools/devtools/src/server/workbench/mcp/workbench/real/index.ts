import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import type { Project } from '../../../rpc/workbench/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import type { ProjectsCalls } from '../../../services/projects/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';

const printProject = (projects: ProjectsCalls, project: Project) =>
  projects.listWorktrees(project.path).pipe(
    Effect.map((worktrees) =>
      [
        `${project.name}  ${project.path}`,
        ...worktrees.flatMap(({ path, branch, workbenches }) => [
          `  ${branch ?? '(detached)'}  ${path}`,
          ...(workbenches.length === 0
            ? ['    no workbench.ts']
            : workbenches.map((file) => `    ${file}`)),
        ]),
      ].join('\n'),
    ),
    Effect.catch(({ message }) =>
      Effect.succeed(
        `${project.name}  ${project.path}  [unreadable: ${message}]`,
      ),
    ),
  );

export const handlers = WorkbenchTools.toLayer(
  Effect.gen(function* () {
    const projects = yield* Projects;
    return {
      workbench_projects: () =>
        Effect.flatMap(projects.list, (listed) =>
          listed.length === 0
            ? Effect.succeed(
                'no project added: workbench_add_project adds one by any folder in it',
              )
            : Effect.map(
                Effect.forEach(listed, (project) =>
                  printProject(projects, project),
                ),
                (printed) => printed.join('\n\n'),
              ),
        ),
      workbench_add_project: ({ folder }) =>
        Effect.flatMap(projects.add(folder), (project) =>
          printProject(projects, project),
        ),
    };
  }),
);

const text = (one: string) => [{ type: 'text' as const, text: one }];

export const workbenchTools = McpServer.toolkit(WorkbenchTools, {
  content: { workbench_projects: text, workbench_add_project: text },
}).pipe(Layer.provide(handlers));
