import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FakeAppSchema,
  NamedStorySchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
} from '../../../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../../../services/fake-builds/contract/index.js';
import { Shots } from '../../../../../services/shots/contract/index.js';

export const RunningSchema = Schema.Struct({
  app: FakeAppSchema,
  files: Schema.String,
});
export type Running = typeof RunningSchema.Type;

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app running in fake mode, from a build of its own that is deleted when it stops',
  requires: [FakeBuilds, Shots],
  input: RunningSchema,
  model: RunningSchema,
  message: {},
  operations: {
    getStories: {
      args: {},
      result: Schema.Array(NamedStorySchema),
      error: ShotsError,
    },
    takeShots: {
      args: {
        story: Schema.optionalKey(Schema.String),
        sizes: Schema.optionalKey(Schema.Array(ShotSizeSchema)),
        scale: Schema.optionalKey(Schema.Number),
        tabs: Schema.optionalKey(Schema.Number),
        saveTo: Schema.optionalKey(Schema.String),
      },
      stream: ShotEventSchema,
      error: ShotsError,
    },
  },
});
