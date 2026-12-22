import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import { BrowserAct } from '../../../../../../../server/workbench/rpc/workbench/contract/index.js';
import { KabukiSessions } from '../../../../../../replica/index.js';
import {
  CloseBrowser,
  WorkbenchBrowsers,
} from '../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';

export const AppBrowserShape = Actor.define('AppBrowser', {
  description:
    'One browser of a web app, watched live: what is clicked and typed on the picture is done in the browser',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(WorkbenchBrowsers, KabukiSessions, CloseBrowser),
  ],
  props: {
    project: Schema.String,
    worktree: Schema.String,
    instance: Schema.String,
    browser: Schema.String,
  },
  data: {
    browsers: WorkbenchBrowsers.data,
    sessions: KabukiSessions.data,
  },
  model: {
    refused: Schema.NullOr(Schema.String),
    waiting: Schema.Array(BrowserAct),
  },
  state: { Idle: {}, Passing: {} },
  message: {
    Acted: Schema.Struct({ act: BrowserAct }).annotate({
      title: 'Do it in the browser',
      description:
        'Moves, clicks, scrolls or types in the browser, by where it is in a page 1280 wide and 800 tall, after everything done before it',
    }),
    Passed: {},
    Closed: Schema.Struct({}).annotate({
      title: 'Stop the browser',
      description: 'Closes the browser, and keeps its sign-in',
    }),
    Returned: Schema.Struct({}).annotate({
      title: 'Go back to the browser',
      description: 'Closes the view of its Kabuki Session, which goes on',
    }),
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools isn’t running.'],
      }),
    },
  },
});
