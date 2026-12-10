import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Doors } from '../../../../../../../services/doors/contract/index.ts';
import { Phone } from '../../../../../../../services/phone/contract/index.ts';
import { Pages } from '../../../../../../../services/pages/contract/index.ts';

export const Standing = Schema.Literals([
  'running',
  'starting',
  'failed',
  'offline',
  'stopped',
]);
export type Standing = typeof Standing.Type;

export const PluginTabShape = Actor.define('PluginTab', {
  description:
    'One app’s own page, drawn in a frame from its door, kept loaded while another tab shows, or why it can’t open while it runs nowhere',
  requires: [Pages, Doors, Phone],
  input: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  props: {
    title: Schema.String,
    standing: Standing,
    places: Schema.Array(
      Schema.Struct({
        computer: Schema.String,
        online: Schema.Boolean,
        line: Schema.String,
        tone: Schema.Literals(['ready', 'busy', 'failed', 'idle']),
        stale: Schema.Boolean,
      }),
    ),
  },
  model: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  state: {
    Finding: {},
    Loading: { url: Schema.String },
    Shown: { url: Schema.String },
    Unreachable: {},
  },
  message: {
    Found: { url: Schema.NullOr(Schema.String) },
    Loaded: {},
    ComputersChosen: Schema.Struct({}).annotate({
      description: 'Leave this app for the Computers tab',
    }),
  },
  emits: { ComputersChosen: {} },
});
