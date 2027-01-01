import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';
import { Tab } from './shared/index.ts';

export const PanelShape = Actor.define('Panel', {
  description:
    'One running app seen from inside, where a page puts it: its Actors, and a Console that runs code in the page',
  requires: [KabukiSession],
  model: { tab: Tab },
  message: {
    Switched: Schema.Struct({ tab: Tab }).annotate({
      title: 'Change tab',
      description: 'Shows the Actors or the Console',
    }),
  },
});
