import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Clip, Removal } from '@kestack/connect-plugin-video/api';
import {
  Block,
  OneVideo,
  Origins,
} from '../../../../../../logic/shared/index.ts';

export const MakeArgs = Schema.Struct({ ...OneVideo.fields, n: Schema.Int });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const CutClipShape = Actor.define('CutClip', {
  description:
    'The clip of one cut of a done video: made on its Computer when the sheet opens, then played from a little before the cut so the lead-in is heard, with the removed span marked.',
  requires: [PluginLinks],
  input: MakeArgs,
  props: Schema.Struct({
    removal: Schema.NullOr(Removal),
    previous: Schema.NullOr(Schema.Int),
    next: Schema.NullOr(Schema.Int),
    origins: Origins,
    block: Schema.NullOr(Block),
    computerName: Schema.String,
  }),
  model: {
    key: Schema.String,
    id: Schema.String,
    n: Schema.Int,
    clip: Schema.NullOr(Clip),
    making: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    ClipMade: { clip: Clip },
    ClipFailed: { problem: Schema.String },
    RetryAsked: asked(
      {},
      'Make the clip again after it failed; refused while its Computer or this device is offline',
    ),
    MoveAsked: asked(
      { n: Schema.Int },
      'Play the previous or the next cut instead, by its number from 0',
    ),
    Dismissed: asked({}, 'Close the clip'),
  },
  emits: {
    Closed: {},
    Moved: { n: Schema.Int },
  },
});
