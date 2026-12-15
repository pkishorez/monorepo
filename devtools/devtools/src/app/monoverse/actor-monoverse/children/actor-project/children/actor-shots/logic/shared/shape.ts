import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';

import { ReadShots } from '../../../../../../../replica/index.js';
import {
  ShotEventSchema,
  ShotSizeSchema,
  StoryShotsSchema,
} from '../../../../../../../server/rpc/shots/contract/index.js';
import { Projects } from '../../../../../../../services/projects/contract/index.js';

const Place = Schema.Struct({
  root: Schema.String,
  branch: Schema.NullOr(Schema.String),
  path: Schema.String,
  name: Schema.String,
});

const Wanted = Schema.Struct({
  story: Schema.NullOr(Schema.String),
  url: Schema.String,
});

const Model = Schema.Struct({
  ...Place.fields,
  url: Schema.NullOr(Schema.String),
  stories: Schema.NullOr(Schema.Array(StoryShotsSchema)),
  size: ShotSizeSchema,
  asking: Schema.NullOr(Wanted),
  running: Schema.NullOr(
    Schema.Struct({
      ...Wanted.fields,
      of: Schema.Number,
      waiting: Schema.Array(Schema.String),
    }),
  ),
  runProblem: Schema.NullOr(Schema.String),
  opened: Schema.NullOr(Schema.String),
  output: Schema.NullOr(Schema.String),
});
export type Model = typeof Model.Type;

export const ShotsShape = Actor.define('Shots', {
  requires: [Projects, ...Replica.requires(ReadShots)],
  input: Place,
  model: Model,
  data: { looked: ReadShots.data },
  message: {
    Retried: Schema.Struct({}).annotate({
      description: 'Look for the pictures again',
    }),
    RunAsked: Schema.Struct({
      story: Schema.NullOr(Schema.String),
    }).annotate({
      description:
        'Play every Story and take its pictures, or only one Story and those that follow from it',
    }),
    UrlAsked: Schema.Struct({}).annotate({
      description: 'Change where the app runs',
    }),
    UrlTyped: Schema.Struct({ url: Schema.String }).annotate({
      description: 'Type the address the app runs at',
    }),
    UrlChosen: Schema.Struct({}).annotate({
      description: 'Run against the address typed',
    }),
    UrlLeft: Schema.Struct({}).annotate({
      description: 'Keep the address the app ran at before',
    }),
    Happened: { event: ShotEventSchema },
    RunEnded: {},
    RunRefused: { problem: Schema.String },
    Stopped: Schema.Struct({}).annotate({
      description: 'Stop taking pictures; those taken stay',
    }),
    SizeChosen: Schema.Struct({ size: ShotSizeSchema }).annotate({
      description: 'See the pictures of a phone, or of a desktop',
    }),
    PictureOpened: Schema.Struct({
      story: Schema.NullOr(Schema.String),
    }).annotate({
      description: 'See the picture of one Story large; null closes it',
    }),
    OutputChosen: Schema.Struct({
      story: Schema.NullOr(Schema.String),
    }).annotate({
      description: 'Read what playing one Story said; null closes it',
    }),
    Left: Schema.Struct({}).annotate({
      description: 'Back to the Package',
    }),
  },
  emits: { Left: {} },
});
