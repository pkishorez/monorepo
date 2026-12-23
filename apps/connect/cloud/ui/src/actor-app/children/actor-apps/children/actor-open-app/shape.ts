import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ComputerApps } from '../../../../../replica/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import { Haptics } from '../../../../../services/haptics/contract/index.ts';

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Why = Schema.String.annotate({
  examples: ['No UI for todos in this page'],
});

export const OpenAppShape = Actor.define('OpenApp', {
  description:
    'One App, shown from one of the Computers it runs on: its own UI in a frame, talking to its server on that Computer',
  requires: [ComputerApps, AppFrames, Haptics],
  input: { id: Schema.String, computerId: ComputerId },
  props: {
    name: Schema.String,
    computers: Schema.Array(
      Schema.Struct({
        computerId: Schema.String,
        name: Schema.String,
        address: Schema.String,
        key: Schema.String,
      }),
    ),
  },
  model: {
    id: Schema.String,
    computerId: ComputerId,
    why: Schema.NullOr(Why),
  },
  message: {
    ComputerPicked: Schema.Struct({ computerId: ComputerId }).annotate({
      title: 'Show from a Computer',
      description:
        'Shows the App from another Computer it runs on, with the data kept there.',
    }),
    FrameFailed: { why: Why },
  },
  data: { apps: ComputerApps.data },
});
