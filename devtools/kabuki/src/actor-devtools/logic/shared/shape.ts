import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import { Page } from '../../../services/page/contract/index.ts';

export const Size = Schema.Literals(['min', 'half', 'full']);

export const Tab = Schema.Literals(['outline', 'world', 'remote']);

const Shown = Schema.Struct({
  size: Size,
  tab: Tab,
  inline: Schema.Boolean,
});

export const DevtoolsShape = Actor.define('Devtools', {
  description:
    'DevTools for one running app: its Actors and what each can do now, the fake world it runs in, and whether DevTools can control it from elsewhere',
  requires: [KabukiSession, Page],
  input: Shown,
  model: Shown.fields,
  message: {
    Sized: Schema.Struct({ size: Size }).annotate({
      title: 'Change its size',
      description:
        'Minimizes the drawer, or opens it at half the screen or all of it',
    }),
    Toggled: Schema.Struct({}).annotate({
      title: 'Open or minimize',
      description: 'Opens the drawer at half the screen, or minimizes it',
    }),
    Switched: Schema.Struct({ tab: Tab }).annotate({
      title: 'Change tab',
      description: 'Shows the Outline, the Fake world or Remote',
    }),
    Located: {},
  },
});

export type Shown = typeof Shown.Type;

export type Tab = typeof Tab.Type;

/** The attribute on the button that opens the drawer, so a picture of the app can leave it out. */
export const DEVTOOLS_BUTTON = 'data-devtools-button';
