import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { KnownFakeApps, OpenTabs } from '../replica/index.js';

export const AppShape = Actor.define('App', {
  description: 'DevTools: its Sidebar, and the page beside it',
  requires: [Navigation, KnownFakeApps, OpenTabs],
  data: { known: KnownFakeApps.data, open: OpenTabs.data },
  message: {
    HomeOpened: Schema.Struct({}).annotate({
      title: 'Go to Home',
      description: 'Goes to Home',
    }),
    TabOpened: Schema.Struct({ name: Schema.String }).annotate({
      title: 'Control an open tab',
      description: 'Goes to the DevTools of an app open in a browser',
    }),
    FakeAppOpened: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open a Fake App',
      description:
        'Goes to one Fake App, by its id: its open tabs and its pictures',
    }),
    ProjectOpened: Schema.Struct({ id: Schema.String }).annotate({
      title: 'Open a Project',
      description:
        'Goes to one Project, by its id: its pull requests, uncommitted changes, comparisons and branches',
    }),
    FakeAppsOpened: Schema.Struct({}).annotate({
      title: 'Go to Fake Apps',
      description:
        'Goes to Fake Apps: every app DevTools keeps, adding one, building one again, removing one',
    }),
  },
});
