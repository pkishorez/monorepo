import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeInstances,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../replica/index.js';

const Named = {
  name: Schema.String.annotate({ examples: ['cloud', 'launcher-1'] }),
};

export const WorktreeShape = Actor.define('Worktree', {
  description:
    'One worktree’s apps in their groups, each with its Instances, and the Instance opened over them',
  requires: [
    Navigation,
    ...Replica.requires(WorkbenchProjects, WorkbenchInstances, ChangeInstances),
  ],
  props: { project: Schema.String, worktree: Schema.String },
  data: {
    projects: WorkbenchProjects.data,
    instances: WorkbenchInstances.data,
  },
  message: {
    AppStarted: Schema.Struct({
      app: Schema.String.annotate({ examples: ['cloud', 'launcher'] }),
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
