import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { FlowNotes } from '../services/flow-notes/contract/index.ts';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';
import { Page } from '../services/page/contract/index.ts';
import { Kept, Mark, Place } from './shared/index.ts';

export const OverlayShape = Actor.define('Overlay', {
  description:
    'The Flows of an app on its fakes and the states of its components, in a card over the app; a small player while one plays; and the floating button that shows and hides them',
  requires: [KabukiSession, FlowNotes, Page],
  input: {
    ...Kept.fields,
    shortcut: Schema.String,
    isOutsideApp: Schema.Boolean,
  },
  model: {
    button: Place,
    shortcut: Schema.String,
    isOutsideApp: Schema.Boolean,
    mark: Mark,
  },
  state: { Closed: {}, Small: {}, Open: {} },
  message: {
    Opened: Schema.Struct({}).annotate({
      title: 'Show the flows',
      description: 'Opens the card with the flows over the app',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Hide the flows',
      description:
        'Closes the card; while a flow plays, the small player takes its place',
    }),
    Shrunk: Schema.Struct({}).annotate({
      title: 'Show the small player',
      description:
        'Shows what plays in a small player beside the button, with the whole app in sight',
    }),
    Pressed: Schema.Struct({}).annotate({
      title: 'Press the button',
      description:
        'Shows or hides the small player; with nothing played, it shows the flows',
    }),
    Moved: Schema.Struct({
      to: Place.annotate({ examples: [{ x: 0, y: 1 }] }),
    }).annotate({
      title: 'Move the button',
      description:
        'Puts the floating button somewhere else, as shares of the screen from its top left',
    }),
    Marked: { mark: Mark },
  },
});
