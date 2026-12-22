import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeInstances,
  WorkbenchApps,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../replica/index.js';
import { WorkbenchServer } from '../../../services/workbench-server/contract/index.js';

const Named = {
  name: Schema.String.annotate({
    examples: ['connect-cloud', 'connect-launcher-1'],
  }),
};

export const WorktreeShape = Actor.define('Worktree', {
  description:
    'One worktree’s apps in their groups, each with its Instances, and the Instance opened over them',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(
      WorkbenchProjects,
      WorkbenchApps,
      WorkbenchInstances,
      ChangeInstances,
    ),
  ],
  props: { project: Schema.String, worktree: Schema.String },
  data: {
    projects: WorkbenchProjects.data,
    apps: WorkbenchApps.data,
    instances: WorkbenchInstances.data,
  },
  model: { refused: Schema.NullOr(Schema.String) },
  message: {
    CheckedAgain: Schema.Struct({}).annotate({
      title: 'Check again',
      description: 'Reads this worktree’s workbench.ts again',
    }),
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools can’t run apps yet.'],
      }),
    },
    AppStarted: Schema.Struct({
      app: Schema.String.annotate({ examples: ['auth', 'connect/launcher'] }),
      way: Schema.NullOr(Schema.String),
    }).annotate({
      title: 'Start an app',
      description:
        'Makes an Instance of an app, the way given when it has ways, and starts it with the apps it uses. An app with many Instances gets one more.',
    }),
    InstanceStarted: Schema.Struct(Named).annotate({
      title: 'Start or restart an Instance',
      description:
        'Builds and starts an Instance, again when it runs, with the data it kept and the apps it uses',
    }),
    InstanceStopped: Schema.Struct(Named).annotate({
      title: 'Stop an Instance',
      description: 'Stops an Instance and keeps its data',
    }),
    InstanceDeleted: Schema.Struct(Named).annotate({
      title: 'Delete an Instance',
      description: 'Stops an Instance and deletes its data',
    }),
    AllStarted: Schema.Struct({}).annotate({
      title: 'Start all',
      description: 'Starts every app of the worktree that is not running',
    }),
    AllStopped: Schema.Struct({}).annotate({
      title: 'Stop all',
      description: 'Stops every Instance of the worktree and keeps their data',
    }),
    InstanceClosed: Schema.Struct({}).annotate({
      title: 'Go back to the apps',
      description: 'Closes the Instance that is open',
    }),
  },
});
