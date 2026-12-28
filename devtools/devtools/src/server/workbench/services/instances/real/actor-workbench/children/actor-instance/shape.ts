import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Addresses } from '../../../../../addresses/contract/index.js';
import { Browsers } from '../../../../../browsers/contract/index.js';
import { Builds } from '../../../../../builds/contract/index.js';
import { Processes } from '../../../../../processes/contract/index.js';
import { Secrets } from '../../../../../secrets/contract/index.js';

const Strings = Schema.Record(Schema.String, Schema.String);

export const Plan = Schema.Struct({
  project: Schema.String,
  app: Schema.String,
  worktree: Schema.String,
  folder: Schema.String,
  log: Schema.String,
  build: Schema.NullOr(Schema.String),
  rebuild: Schema.Boolean,
  play: Schema.NullOr(
    Schema.Struct({
      since: Schema.Number,
      tree: Schema.NullOr(Schema.String),
    }),
  ),
  run: Schema.Union([
    Schema.TaggedStruct('Command', {
      command: Schema.String,
      env: Strings,
    }),
    Schema.TaggedStruct('StaticSite', {
      files: Schema.String,
      routes: Strings,
    }),
  ]),
  env: Strings,
  secrets: Strings,
  address: Schema.NullOr(
    Schema.Struct({ host: Schema.String, port: Schema.Number }),
  ),
  placeName: Schema.String,
  webApp: Schema.NullOr(Schema.Struct({ folder: Schema.String })),
  uses: Schema.Array(Schema.Struct({ app: Schema.String, url: Schema.String })),
  waitsFor: Schema.Array(
    Schema.Struct({ app: Schema.String, port: Schema.Number }),
  ),
});

export type Plan = typeof Plan.Type;

export const InstanceShape = Actor.define('Instance', {
  description:
    'One Instance of an app since it was first started: built, then running, until it is stopped or ends by itself',
  requires: [Addresses, Browsers, Builds, Processes, Secrets],
  input: { plan: Plan },
  model: { plan: Plan, run: Schema.Number },
  state: {
    Building: {},
    Running: { isAnswering: Schema.Boolean },
    Stopping: { next: Schema.NullOr(Plan) },
    Stopped: {},
    Failed: { problem: Schema.String },
  },
  message: {
    StartAsked: { plan: Plan },
    StopAsked: {},
    Built: {},
    Answered: {},
    Ended: {
      problem: Schema.NullOr(Schema.String).annotate({
        examples: [null, 'It stopped by itself, with code 1.'],
      }),
    },
  },
  operations: {
    start: { args: { plan: Plan }, result: Schema.Void },
    stop: { args: {}, result: Schema.Void },
    answer: { args: {}, result: Schema.Void },
    settle: { args: {}, result: Schema.Void },
  },
});
