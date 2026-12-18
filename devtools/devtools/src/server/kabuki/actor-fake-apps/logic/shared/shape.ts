import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FakeAppRefused,
  FakeAppSchema,
  RecentFakeAppSchema,
  StartEventSchema,
} from '../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../services/fake-builds/contract/index.js';
import { RecentApps } from '../../../services/recent-apps/contract/index.js';
import { RunningSchema } from '../../children/actor-fake-app/index.js';

const BuildingSchema = Schema.Struct({
  build: Schema.String,
  folder: Schema.String,
  id: Schema.String,
});

export const FakeAppsShape = Actor.define('FakeApps', {
  description:
    'The apps running in fake mode, at most one for each folder, and those that ran before. Only the folders of those outlive DevTools.',
  requires: [FakeBuilds, RecentApps],
  input: Schema.Struct({ origin: Schema.String }),
  model: {
    origin: Schema.String,
    building: Schema.Array(BuildingSchema),
    running: Schema.Array(RunningSchema),
    recent: Schema.Array(RecentFakeAppSchema),
  },
  message: {
    BuildBegan: {
      build: Schema.String,
      folder: Schema.String,
      name: Schema.String,
      again: Schema.Boolean,
    },
    BuildEnded: { build: Schema.String },
    Built: {
      build: Schema.String,
      name: Schema.String,
      files: Schema.String,
      builtAt: Schema.Number,
    },
    Stopped: { id: Schema.String },
    Recalled: { recent: Schema.Array(RecentFakeAppSchema) },
    Forgotten: { folder: Schema.String },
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
    startFakeApp: {
      args: {
        folder: Schema.String,
        again: Schema.optionalKey(Schema.Boolean),
      },
      stream: StartEventSchema,
      error: FakeAppRefused,
    },
    stopFakeApp: {
      args: { folder: Schema.String },
      result: FakeAppSchema,
      error: FakeAppRefused,
    },
    forgetRecent: {
      args: { folder: Schema.String },
      result: Schema.Void,
    },
  },
});
