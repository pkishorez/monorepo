import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddProject,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../replica/index.js';

export const ProjectsShape = Actor.define('Projects', {
  description:
    'The projects with a workbench.ts, in the Sidebar, each with how many of its Instances run now',
  requires: [
    Navigation,
    ...Replica.requires(WorkbenchProjects, WorkbenchInstances, AddProject),
  ],
  data: {
    projects: WorkbenchProjects.data,
    instances: WorkbenchInstances.data,
  },
  message: {
    ProjectAdded: Schema.Struct({
      folder: Schema.String.annotate({ examples: ['/Users/ada/code/blog'] }),
    }).annotate({
      title: 'Add a project',
      description:
        'Adds the project in a folder to the Workbench, by its whole path, and opens it',
    }),
  },
});
