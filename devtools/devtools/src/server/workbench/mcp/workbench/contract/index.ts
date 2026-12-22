import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';

const Text = Schema.String;

export const WorkbenchTools = Toolkit.make(
  Tool.make('workbench_projects', {
    description:
      'The projects added, each with its git worktrees and the workbench.ts files in each, by absolute path. A Workbench is one workbench.ts in one worktree.',
    success: Text,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_add_project', {
    description:
      'Adds the git project that holds folder, any folder in any of its worktrees; answers it as workbench_projects does.',
    parameters: Schema.Struct({ folder: Schema.String }),
    success: Text,
    failure: NotAProject,
  }),
);
