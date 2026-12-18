import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';

export const AppShape = Actor.define('App', {
  description: 'DevTools: its Sidebar, and the page beside it',
  requires: [Navigation],
  message: {
    HomeOpened: Schema.Struct({}).annotate({ description: 'Goes to Home' }),
    FakeAppsOpened: Schema.Struct({}).annotate({
      description:
        'Goes to Fake Apps: those running, starting one, stopping it',
    }),
  },
});
