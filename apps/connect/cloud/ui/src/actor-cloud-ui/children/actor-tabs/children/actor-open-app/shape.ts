import { Schema } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownComputers } from '../../../../../replica/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import { Haptics } from '../../../../../services/haptics/contract/index.ts';
import { Account, Connections } from '../../../../shared/index.ts';
import { Went } from '../../shared/index.ts';

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Why = Schema.String.annotate({
  examples: ['No UI for todos in this page'],
});

export const OpenAppShape = Actor.define('OpenApp', {
  description:
    'The tab of one App: its own UI in a frame, talking to its server on one of the Computers it runs on',
  requires: [
    AppFrames,
    Haptics,
    KeyValueStore.KeyValueStore,
    ...Replica.requires(KnownComputers),
  ],
  props: {
    account: Account,
    connections: Connections,
    app: Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      icon: Schema.String,
    }),
    isChoosing: Schema.Boolean,
  },
  state: {
    Recalling: {},
    Waiting: {},
    Shown: { computerId: ComputerId, why: Schema.NullOr(Why) },
  },
  message: {
    Went,
    Recalled: { computerId: Schema.NullOr(ComputerId) },
    ComputerMet: { computerId: ComputerId },
    ComputerPicked: Schema.Struct({ computerId: ComputerId }).annotate({
      title: 'Show from a Computer',
      description:
        'Shows the App from another Computer it runs on, with the data kept there.',
    }),
    FrameFailed: { why: Why },
    ChoiceAsked: Schema.Struct({}).annotate({
      title: 'Choose its Computer',
      description: 'Asks which Computer to show the App from.',
    }),
    ChoiceEnded: Schema.Struct({}).annotate({
      title: 'Keep its Computer',
      description: 'Closes the question, and changes nothing.',
    }),
  },
  emits: { Went, ChoiceAsked: {}, ChoiceEnded: {} },
  data: { computers: KnownComputers.data },
});
