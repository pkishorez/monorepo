import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Pages } from '../../../../../../../services/pages/contract/index.ts';

export const PluginPageShape = Actor.define('PluginPage', {
  description:
    'One Plugin’s own page, drawn in a frame from its own address, and kept loaded while another tab shows',
  requires: [Pages],
  input: Schema.Struct({
    plugin: Schema.String,
    computer: Schema.NullOr(Schema.String),
  }),
  props: { title: Schema.String },
  model: Schema.Struct({
    plugin: Schema.String,
    computer: Schema.NullOr(Schema.String),
  }),
  state: {
    Finding: {},
    Loading: { url: Schema.String },
    Shown: { url: Schema.String },
    Unreachable: {},
  },
  message: {
    Found: { url: Schema.NullOr(Schema.String) },
    Loaded: Schema.Struct({}).annotate({
      description:
        'The page finished loading in its frame; the frame itself says so',
    }),
  },
});
