import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  StartInstances,
  StopInstances,
  WorkbenchApps,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../replica/index.js';
import { Asked } from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { WorkbenchServer } from '../../../services/workbench-server/contract/index.js';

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
      StartInstances,
      StopInstances,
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
        examples: ['DevTools isn’t running.'],
      }),
    },
    Started: Schema.Struct({ what: Asked }).annotate({
      title: 'Start',
      description:
        'Builds and starts an app one way, an Instance again, or every app of a group or of the worktree that is not running. Only what is asked, never what it uses. An app with many Instances gets one more.',
    }),
    Stopped: Schema.Struct({ what: Asked }).annotate({
      title: 'Stop',
      description:
        'Stops an app, an Instance, a group or everything, and keeps their data',
    }),
    InstanceClosed: Schema.Struct({}).annotate({
      title: 'Go back to the apps',
      description: 'Closes the Instance that is open',
    }),
  },
});
