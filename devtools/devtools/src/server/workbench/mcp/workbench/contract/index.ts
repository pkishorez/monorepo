import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';

const Text = Schema.String;

export const WorkbenchTools = Toolkit.make(
  Tool.make('workbench_projects', {
    description:
      'The projects added, each with its git worktrees by absolute path, and which have no workbench.ts at their root. A Workbench is the workbench.ts of one worktree.',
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
