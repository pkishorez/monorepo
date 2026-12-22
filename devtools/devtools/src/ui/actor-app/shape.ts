import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { KabukiSessions } from '../replica/index.js';

export const AppShape = Actor.define('App', {
  description:
    'DevTools: a Sidebar with a section for each tool, and the page of the one open beside it',
  requires: [Navigation, KabukiSessions],
  data: { sessions: KabukiSessions.data },
  message: {
    HomeOpened: Schema.Struct({}).annotate({
      title: 'Go to Home',
      description: 'Goes to Home',
    }),
    KabukiAppOpened: Schema.Struct({
      name: Schema.String.annotate({ examples: ['swift-raven'] }),
    }).annotate({
      title: 'Open a Kabuki app',
      description:
        'Goes to the page of one Kabuki Session, by its name, to see and control the app',
    }),
    ProjectOpened: Schema.Struct({
      project: Schema.String.annotate({ examples: ['monorepo'] }),
    }).annotate({
      title: 'Open a project',
      description:
        'Goes to the worktrees of one project in the Workbench, to run its apps',
    }),
  },
});
