import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FakeAppRefused,
  FakeAppSchema,
  KeptFakeAppSchema,
  StartEventSchema,
  WhereSchema,
} from '../../rpc/contract/index.js';
import { FakeBuilds } from '../services/fake-builds/contract/index.js';
import { KeptApps } from '../services/kept-apps/contract/index.js';
import { RunningSchema } from './children/actor-fake-app/index.js';

const BuildingSchema = Schema.Struct({
  build: Schema.String,
  id: Schema.String,
});

const ServedSchema = Schema.Struct({
  id: Schema.String,
  files: Schema.String,
  builtAt: Schema.Number,
});

export const FakeAppsShape = Actor.define('FakeApps', {
  description:
    'The apps DevTools keeps, one for each folder, until each is Removed, and the builds of them it serves. Both outlive DevTools.',
  requires: [FakeBuilds, KeptApps],
  input: Schema.Struct({ origin: Schema.String }),
  model: {
    origin: Schema.String,
    recalled: Schema.Boolean,
    kept: Schema.Array(KeptFakeAppSchema),
    building: Schema.Array(BuildingSchema),
    running: Schema.Array(RunningSchema),
  },
  message: {
    Recalled: {
      kept: Schema.Array(KeptFakeAppSchema),
      served: Schema.Array(ServedSchema),
    },
    Added: { folder: Schema.String, name: Schema.String, where: WhereSchema },
    Located: { id: Schema.String, where: WhereSchema },
    BuildBegan: { build: Schema.String, id: Schema.String },
    BuildEnded: { build: Schema.String },
    Built: {
      build: Schema.String,
      files: Schema.String,
      builtAt: Schema.Number,
    },
    Removed: { id: Schema.String },
    Remembered: {},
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
    addFakeApp: {
      args: { folder: Schema.String },
      result: KeptFakeAppSchema,
      error: FakeAppRefused,
    },
    startFakeApp: {
      args: {
        folder: Schema.String,
        again: Schema.optionalKey(Schema.Boolean),
      },
      stream: StartEventSchema,
      error: FakeAppRefused,
    },
    removeFakeApp: {
      args: { id: Schema.String },
      result: Schema.Void,
    },
    locate: {
      args: {},
      result: Schema.Void,
    },
  },
});
