import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  DeleteInstance,
  OpenBrowser,
  StartInstances,
  StopInstances,
  StopScenarios,
  WorkbenchApps,
  WorkbenchBrowsers,
  WorkbenchInstances,
  WorkbenchLog,
  WorkbenchProjects,
} from '../../../../../replica/index.js';
import { KabukiSessions } from '../../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';
import { Refused } from '../../shared/index.js';

const way = Schema.String.annotate({ examples: ['fake', 'google'] });

export const AppInstanceShape = Actor.define('AppInstance', {
  description:
    'One Instance of an app in a worktree: its status, its address, the way it runs, the Kabuki Sessions in it, and its log',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(
      WorkbenchProjects,
      WorkbenchApps,
      WorkbenchInstances,
      WorkbenchBrowsers,
      WorkbenchLog,
      KabukiSessions,
      StartInstances,
      StopInstances,
      StopScenarios,
      DeleteInstance,
      OpenBrowser,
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
    browsers: WorkbenchBrowsers.data,
    log: WorkbenchLog.data,
    sessions: KabukiSessions.data,
  },
  model: { refused: Schema.NullOr(Refused) },
  state: {
    Idle: {},
    AskingSecrets: { way: Schema.String },
    AskingTakeOver: { way: Schema.String },
  },
  message: {
    Started: Schema.Struct({}).annotate({
      title: 'Start or restart it',
      description:
        'Starts this Instance, again when it runs, built first when code changed',
    }),
    Rebuilt: Schema.Struct({}).annotate({
      title: 'Build and start it',
      description: 'Starts it the same, built even when no code changed',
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
    WaySwitched: Schema.Struct({ way }).annotate({
      title: 'Switch the way it runs',
      description:
        'Stops this way, keeping its data, and starts the app the other way',
    }),
    BrowserAsked: Schema.Struct({
      kind: OpenBrowser.args.fields.kind,
    }).annotate({
      title: 'Open a browser',
      description:
        'Opens one more browser on this web app, Chrome or Safari of an iPhone, with a sign-in of its own, and shows its page',
    }),
    SecretsEntered: Schema.Struct({
      values: Schema.Record(Schema.String, Schema.Redacted(Schema.String)),
    }).annotate({
      title: 'Save the secrets',
      description:
        'Keeps the values this way needs on this computer, for the project, and starts it',
    }),
    SecretsKept: { way },
    TakeOverConfirmed: Schema.Struct({}).annotate({
      title: 'Stop it there, start it here',
      description:
        'Stops the Instance of another worktree that holds this address, and starts this one',
    }),
    Dismissed: Schema.Struct({}).annotate({
      title: 'Never mind',
      description: 'Closes the question, and starts nothing',
    }),
    Returned: Schema.Struct({}).annotate({
      title: 'Go back to the app',
      description: 'Closes the view of its Kabuki Session, which goes on',
    }),
    TestsStopped: Schema.Struct({}).annotate({
      title: 'Stop the tests',
      description: 'Stops the Scenarios that play and those that wait',
    }),
    RefusalSeen: {},
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools isn’t running.'],
      }),
    },
  },
});
