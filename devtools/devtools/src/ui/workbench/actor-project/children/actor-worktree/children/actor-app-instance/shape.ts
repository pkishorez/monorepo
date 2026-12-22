import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeInstances,
  WorkbenchApps,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';

export const AppInstanceShape = Actor.define('AppInstance', {
  description:
    'One Instance of an app in a worktree: its status, its address, the way it runs, and its output',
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
  props: {
    project: Schema.String,
    worktree: Schema.String,
    instance: Schema.String,
  },
  data: {
    projects: WorkbenchProjects.data,
    apps: WorkbenchApps.data,
    instances: WorkbenchInstances.data,
  },
  message: {
    Started: Schema.Struct({}).annotate({
      title: 'Start or restart it',
      description: 'Builds and starts this Instance, again when it runs',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop it',
      description: 'Stops this Instance and keeps its data',
    }),
    Deleted: Schema.Struct({}).annotate({
      title: 'Delete it',
      description:
        'Stops this Instance, deletes its data, and goes back to the worktree',
    }),
    WaySwitched: Schema.Struct({
      way: Schema.String.annotate({ examples: ['fake', 'google'] }),
    }).annotate({
      title: 'Switch the way it runs',
      description:
        'Stops this way, keeping its data, and starts the app the other way',
    }),
  },
});
