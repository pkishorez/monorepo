import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FakeAppSchema,
  NamedSceneSchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
} from '../../../../rpc/contract/index.js';
import { Shots } from '../../../../services/shots/contract/index.js';

export const RunningSchema = Schema.Struct({
  build: Schema.String,
  app: FakeAppSchema,
  files: Schema.String,
});
export type Running = typeof RunningSchema.Type;

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app DevTools serves a build of, kept until the app is Removed',
  requires: [Shots],
  input: RunningSchema,
  model: RunningSchema.fields,
  message: {},
  operations: {
    getScenes: {
      args: {},
      result: Schema.Array(NamedSceneSchema),
      error: ShotsError,
    },
    takeShots: {
      args: {
        scene: Schema.optionalKey(Schema.String),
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
