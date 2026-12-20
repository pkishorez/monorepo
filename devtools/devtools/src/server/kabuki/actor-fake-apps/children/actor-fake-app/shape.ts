import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  AskedShotsSchema,
  FakeAppSchema,
  NamedSceneSchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
} from '../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../services/fake-builds/contract/index.js';
import { Shots } from '../../../services/shots/contract/index.js';

export const RunningSchema = Schema.Struct({
  build: Schema.String,
  app: FakeAppSchema,
  files: Schema.String,
});
export type Running = typeof RunningSchema.Type;

const PictureSchema = Schema.Struct({ file: Schema.String, at: Schema.Number });

const ShotSchema = Schema.TaggedUnion({
  Absent: {},
  Waiting: { before: Schema.NullOr(PictureSchema) },
  Taken: PictureSchema.fields,
  Missed: { reason: Schema.String },
});

const PicturedSchema = Schema.Struct({
  ...NamedSceneSchema.fields,
  mobile: ShotSchema,
  desktop: ShotSchema,
});

export const FakeAppShape = Actor.define('FakeApp', {
  description:
    'One app running in fake mode, from a build of its own that is deleted when it stops',
  requires: [FakeBuilds, Shots],
  input: RunningSchema,
  model: {
    ...RunningSchema.fields,
    scenes: Schema.Array(PicturedSchema),
    refused: Schema.NullOr(Schema.String),
  },
  state: {
    Resting: {},
    Taking: AskedShotsSchema.fields,
  },
  message: {
    Asked: AskedShotsSchema.fields,
    NotListed: { reason: Schema.String },
    EndAsked: {},
    Listed: {
      scenes: Schema.Array(NamedSceneSchema),
      sizes: Schema.Array(ShotSizeSchema),
      all: Schema.Boolean,
    },
    Pictured: { scene: Schema.String, size: ShotSizeSchema, shot: ShotSchema },
    Ended: { refused: Schema.NullOr(Schema.String) },
    Left: {},
  },
  operations: {
    beginShots: {
      args: AskedShotsSchema.fields,
      result: Schema.Void,
    },
    endShots: { args: {}, result: Schema.Void },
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
