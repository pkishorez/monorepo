import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  CloseBrowser,
  DeleteInstance,
  OpenBrowser,
  PlayScenarios,
  StartInstances,
  StopInstances,
  StopScenarios,
  WorkbenchApps,
  WorkbenchBrowsers,
  WorkbenchInstances,
  WorkbenchProjects,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../replica/index.js';
import { Asked } from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { KabukiSessions } from '../../../../replica/index.js';
import { WorkbenchServer } from '../../../services/workbench-server/contract/index.js';
import { Refused } from './shared/index.js';

export const WorktreeShape = Actor.define('Worktree', {
  description:
    'One worktree’s apps in their groups, each with its Instances and their browsers, and the one opened over them',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(
      WorkbenchProjects,
      WorkbenchApps,
      WorkbenchInstances,
      WorkbenchBrowsers,
      WorkbenchScenarios,
      WorkbenchScenarioRuns,
      KabukiSessions,
      StartInstances,
      StopInstances,
      DeleteInstance,
      OpenBrowser,
      CloseBrowser,
      PlayScenarios,
      StopScenarios,
    ),
  ],
  props: { project: Schema.String, worktree: Schema.String },
  data: {
    projects: WorkbenchProjects.data,
    apps: WorkbenchApps.data,
    instances: WorkbenchInstances.data,
    browsers: WorkbenchBrowsers.data,
    scenarios: WorkbenchScenarios.data,
    runs: WorkbenchScenarioRuns.data,
    sessions: KabukiSessions.data,
  },
  model: { refused: Schema.NullOr(Refused) },
  message: {
    CheckedAgain: Schema.Struct({}).annotate({
      title: 'Check again',
      description: 'Reads this worktree’s workbench.ts and its tests again',
    }),
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools isn’t running.'],
      }),
    },
    RefusalSeen: {},
    Started: Schema.Struct({ what: Asked }).annotate({
      title: 'Start',
      description:
        'Starts an app one way, an Instance again, or every app of a group or of the worktree that is not running. Only what is asked, never what it uses. An app with many Instances gets one more. Builds first only when code changed.',
    }),
    Rebuilt: Schema.Struct({ what: Asked }).annotate({
      title: 'Build and start',
      description: 'Starts the same, and builds even when no code changed',
    }),
    TestsPlayed: Schema.Struct({
      groups: Schema.Array(Schema.String).annotate({
        examples: [['connect']],
      }),
    }).annotate({
      title: 'Play the tests of some groups',
      description:
        'Plays every Scenario of these groups together, on the running apps of this worktree',
    }),
    TestsStopped: Schema.Struct({}).annotate({
      title: 'Stop the tests',
      description: 'Stops the Scenarios that play and those that wait',
    }),
    Stopped: Schema.Struct({ what: Asked }).annotate({
      title: 'Stop',
      description:
        'Stops an app, an Instance, a group or everything, and keeps their data',
    }),
    Deleted: Schema.Struct({
      instance: Schema.String.annotate({ examples: ['connect-ui'] }),
    }).annotate({
      title: 'Delete an Instance',
      description: 'Stops an Instance and deletes its data',
    }),
    BrowserAdded: Schema.Struct({
      instance: Schema.String.annotate({ examples: ['connect-ui'] }),
    }).annotate({
      title: 'Open a browser',
      description:
        'Opens one more browser on a running web app, with a sign-in of its own',
    }),
    BrowserStopped: Schema.Struct({
      id: Schema.String.annotate({
        examples: ['browser-1.ui.connect.main.shop'],
      }),
    }).annotate({
      title: 'Stop a browser',
      description: 'Closes a browser of a web app, and keeps its sign-in',
    }),
    Returned: Schema.Struct({}).annotate({
      title: 'Go back to the apps',
      description: 'Closes what is open over the apps, which goes on running',
    }),
  },
});
