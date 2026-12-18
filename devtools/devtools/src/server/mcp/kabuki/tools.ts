import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';

import { ShotSizeSchema, ShotsError } from '../../rpc/contract/index.js';

export const KabukiTools = Toolkit.make(
  Tool.make('kabuki_shots', {
    description:
      'Plays every Story of the Kabuki app running at url, in fake mode, and saves a picture of each in folder, an absolute path, as <size>/<story>.png. story: only that Story and the ones after it; size: only that size. Answers how many were taken, and each Story that gave none, with why.',
    parameters: Schema.Struct({
      url: Schema.String,
      folder: Schema.String,
      story: Schema.optionalKey(Schema.String),
      size: Schema.optionalKey(ShotSizeSchema),
      scale: Schema.optionalKey(Schema.Literals([1, 2])),
    }),
    success: Schema.String,
    failure: ShotsError,
  }),
);
