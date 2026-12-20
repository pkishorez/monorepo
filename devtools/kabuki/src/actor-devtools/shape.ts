import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';
import { Page } from '../services/page/contract/index.ts';

export const Size = Schema.Literals(['min', 'half', 'full']);

export const Tab = Schema.Literals(['scenes', 'world', 'inside', 'remote']);

const Shown = Schema.Struct({
  size: Size,
  tab: Tab,
  inline: Schema.Boolean,
});

export const DevtoolsShape = Actor.define('Devtools', {
  description:
    'DevTools for one running app: its Scenes, the fake world it runs in, its Actors and what each can do now, and whether DevTools can control it from elsewhere',
  requires: [KabukiSession, Page],
  input: Shown,
  model: Shown.fields,
  message: {
    Sized: Schema.Struct({ size: Size }).annotate({
      title: 'Change its size',
      description:
        'Minimizes the Panel, or opens it at half the screen or all of it',
    }),
    Toggled: Schema.Struct({}).annotate({
      title: 'Open or minimize',
      description: 'Opens the Panel at half the screen, or minimizes it',
    }),
    Switched: Schema.Struct({ tab: Tab }).annotate({
      title: 'Change tab',
      description: 'Shows the Scenes, the World, Inside or Remote',
    }),
    Located: {},
  },
});

export type Shown = typeof Shown.Type;

export type Tab = typeof Tab.Type;

export const DEVTOOLS_BUTTON = 'data-devtools-button';
