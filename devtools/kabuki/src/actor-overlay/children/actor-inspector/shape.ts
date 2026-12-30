import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import { Speed } from '../../shared/index.ts';
import { Mark, Tab, Wide } from './shared/index.ts';

export const InspectorShape = Actor.define('Inspector', {
  description:
    'One running app seen from inside: its Actors, what it can play and its Fakes when it runs on fakes, and a console that runs code in its page',
  requires: [KabukiSession],
  input: { tab: Tab, wide: Wide, floats: Schema.Boolean },
  props: { awake: Schema.Boolean, speed: Speed },
  model: {
    tab: Tab,
    wide: Wide,
    floats: Schema.Boolean,
    isSmall: Schema.Boolean,
    hasFakes: Schema.Boolean,
  },
  message: {
    Switched: Schema.Struct({ tab: Tab }).annotate({
      title: 'Change tab',
      description:
        'Shows what the app can play, its Fakes, its Actors or the Console',
    }),
    Found: {},
    Widened: {},
    Shrunk: Schema.Struct({}).annotate({
      title: 'Make it small',
      description:
        'Turns the whole of DevTools back into the card beside its button',
    }),
    Located: {},
    Picking: {},
    Picked: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    SpeedPicked: { speed: Speed },
  },
  emits: {
    Switched: { tab: Tab },
    Located: {},
    Picking: {},
    Picked: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    SpeedPicked: { speed: Speed },
  },
});
