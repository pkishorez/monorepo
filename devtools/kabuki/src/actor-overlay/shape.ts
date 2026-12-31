import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';
import { Page } from '../services/page/contract/index.ts';
import { Mark } from './children/actor-inspector/index.ts';
import { Kept, Place } from './shared/index.ts';

export const OverlayShape = Actor.define('Overlay', {
  description:
    'DevTools over the running app: the Inspector, the whole screen on a phone and a column beside the page on a desktop, with whether DevTools sees the app, and the floating button that shows and hides it',
  requires: [KabukiSession, Page],
  input: {
    ...Kept.fields,
    shortcut: Schema.String,
    isOutsideApp: Schema.Boolean,
  },
  model: {
    width: Schema.Number,
    button: Place,
    shortcut: Schema.String,
    isOutsideApp: Schema.Boolean,
    mark: Mark,
  },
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
    Resized: Schema.Struct({
      width: Schema.Number.annotate({ examples: [320, 400, 720] }),
    }).annotate({
      title: 'Resize the column',
      description:
        'Makes the column beside the page on a desktop wider or narrower',
    }),
    Moved: Schema.Struct({
      to: Place.annotate({ examples: [{ x: 0, y: 1 }] }),
    }).annotate({
      title: 'Move the button',
      description:
        'Puts the floating button somewhere else, as shares of the screen from its top left',
    }),
    SteppedAside: {},
    Returned: {},
    Marked: { mark: Mark },
  },
});
