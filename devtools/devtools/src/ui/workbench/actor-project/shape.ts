import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  RemoveProject,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../replica/index.js';
import { WorkbenchServer } from '../services/workbench-server/contract/index.js';

export const ProjectShape = Actor.define('Project', {
  description:
    'One project’s worktrees, those with something running first, and the one opened over them',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(WorkbenchProjects, WorkbenchInstances, RemoveProject),
  ],
  props: { project: Schema.String },
  data: {
    projects: WorkbenchProjects.data,
    instances: WorkbenchInstances.data,
  },
  model: { refused: Schema.NullOr(Schema.String) },
  message: {
    Refused: {
      message: Schema.String.annotate({
        examples: ['Tests are using ui.'],
      }),
    },
    RefusalSeen: {},
    Removed: Schema.Struct({}).annotate({
      title: 'Remove the project',
      description:
        'Takes the project off the Workbench and stops its apps; its folder and its data stay',
    }),
    WorktreeClosed: Schema.Struct({}).annotate({
      title: 'Go back to the worktrees',
      description: 'Closes the worktree that is open',
    }),
  },
});
