import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import { Tab, Wide } from './shared/index.ts';

export const InspectorShape = Actor.define('Inspector', {
  description:
    'One running app seen from inside: its Actors, its Scenes and fake world when it runs on fakes, and a console that runs code in its page',
  requires: [KabukiSession],
  input: { tab: Tab, wide: Wide },
  model: { tab: Tab, wide: Wide },
  message: {
    Switched: Schema.Struct({ tab: Tab }).annotate({
      title: 'Change tab',
      description: 'Shows the Actors, the Scenes, the World or the Console',
    }),
    Located: {},
    Picking: {},
    Picked: {},
  },
  emits: { Switched: { tab: Tab }, Located: {}, Picking: {}, Picked: {} },
});
