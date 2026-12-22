import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import { WorkbenchInstances, WorkbenchProjects } from '../replica/index.js';

export const ProjectsShape = Actor.define('Projects', {
  description:
    'The projects of the Workbench, in the Sidebar, each with how many of its Instances run now, and the folders to add one from',
  requires: [
    Navigation,
    ...Replica.requires(WorkbenchProjects, WorkbenchInstances),
  ],
  data: {
    projects: WorkbenchProjects.data,
    instances: WorkbenchInstances.data,
  },
  model: { opened: Schema.Number },
  state: { Idle: {}, Choosing: {} },
  message: {
    AddAsked: Schema.Struct({}).annotate({
      title: 'Add a project',
      description: 'Opens the folders of this computer, at the home folder',
    }),
    Dismissed: Schema.Struct({}).annotate({
      title: 'Close the folders',
      description: 'Closes the folders without adding a project',
    }),
    ProjectChosen: {
      project: Schema.String.annotate({ examples: ['monorepo'] }),
    },
  },
});
