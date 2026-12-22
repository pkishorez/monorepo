import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';
import { Page } from '../services/page/contract/index.ts';
import { Tab } from './children/actor-inspector/index.ts';

const Kept = {
  width: Schema.Number,
  tab: Tab,
  shortcut: Schema.String,
  button: Schema.Boolean,
};

export const OverlayShape = Actor.define('Overlay', {
  description:
    'DevTools over the running app: the Inspector, the whole screen on a phone and a column beside the page on a desktop, with whether DevTools sees the app',
  requires: [KabukiSession, Page],
  input: { open: Schema.Boolean, ...Kept },
  model: Kept,
  state: { Closed: {}, Open: {}, Aside: {} },
  message: {
    Opened: Schema.Struct({}).annotate({
      title: 'Open DevTools',
      description:
        'Opens DevTools over the app: the whole screen on a phone, a column beside the page on a desktop',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close DevTools',
      description: 'Closes DevTools and gives the app back its whole page',
    }),
    Toggled: {},
    Resized: Schema.Struct({
      width: Schema.Number.annotate({ examples: [320, 400, 720] }),
    }).annotate({
      title: 'Resize the column',
      description:
        'Makes the column beside the page on a desktop wider or narrower',
    }),
    Switched: { tab: Tab },
    SteppedAside: {},
    Returned: {},
  },
});
