import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FakeAppRefused,
  FakeAppSchema,
  StartEventSchema,
} from '../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../services/fake-builds/contract/index.js';
import { RunningSchema } from '../../children/actor-fake-app/index.js';

const BuildingSchema = Schema.Struct({
  build: Schema.String,
  folder: Schema.String,
  id: Schema.String,
});

export const FakeAppsShape = Actor.define('FakeApps', {
  description:
    'The apps running in fake mode, at most one for each folder. Nothing is kept once DevTools stops.',
  requires: [FakeBuilds],
  input: Schema.Struct({ origin: Schema.String }),
  model: {
    origin: Schema.String,
    building: Schema.Array(BuildingSchema),
    running: Schema.Array(RunningSchema),
  },
  message: {
    BuildBegan: {
      build: Schema.String,
      folder: Schema.String,
      name: Schema.String,
    },
    BuildEnded: { build: Schema.String },
    Built: {
      build: Schema.String,
      name: Schema.String,
      files: Schema.String,
      builtAt: Schema.Number,
    },
    Stopped: { id: Schema.String },
  },
  operations: {
    getFakeApps: {
      args: {},
      result: Schema.Array(FakeAppSchema),
    },
    getFakeApp: {
      args: { folder: Schema.String },
      result: FakeAppSchema,
      error: FakeAppRefused,
    },
    startFakeApp: {
      args: { folder: Schema.String },
      stream: StartEventSchema,
      error: FakeAppRefused,
    },
    stopFakeApp: {
      args: { folder: Schema.String },
      result: FakeAppSchema,
      error: FakeAppRefused,
    },
  },
});
