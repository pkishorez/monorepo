import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { Account, Connections } from '../../shared/index.ts';
import { Place, Went } from './shared/index.ts';

export const TabsShape = Actor.define('Tabs', {
  description:
    'Where the signed-in User is: on the Computers tab, or on the tab of one of their Apps. An App opened once keeps running behind the others',
  requires: Replica.requires(KnownComputers, KnownReleases),
  props: { account: Account, connections: Connections },
  model: {
    at: Place,
    opened: Schema.Array(Schema.String),
    isChoosing: Schema.Boolean,
  },
  message: {
    Went,
    AppGone: { app: Schema.String.annotate({ examples: ['todos', 'notes'] }) },
    ChoiceAsked: Schema.Struct({}).annotate({
      title: 'Choose its Computer',
      description:
        'Pressing the tab of the App on the screen asks which Computer to show it from.',
    }),
    ChoiceEnded: {},
    SignOutAsked: {},
  },
  emits: { SignOutAsked: {} },
  data: { computers: KnownComputers.data, releases: KnownReleases.data },
});
