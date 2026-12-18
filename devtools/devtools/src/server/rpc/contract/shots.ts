import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const sizes = ['mobile', 'desktop'] as const;

export const ShotSizeSchema = Schema.Literals(sizes);
export type ShotSize = typeof ShotSizeSchema.Type;

export const RunSchema = Schema.Struct({
  steps: Schema.Array(
    Schema.Struct({
      story: Schema.String,
      label: Schema.String,
      ok: Schema.Boolean,
      reason: Schema.NullOr(Schema.String),
    }),
  ),
  failure: Schema.NullOr(Schema.String),
}).annotate({
  title: 'Run',
  description:
    'What playing one Story said: every step on the way to it and whether it worked, and why it failed, if it did.',
});
export type Run = typeof RunSchema.Type;

export const NamedStorySchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  depth: Schema.Number,
});
export type NamedStory = typeof NamedStorySchema.Type;

export const ShotEventSchema = Schema.TaggedUnion({
  Listed: { stories: Schema.Array(NamedStorySchema) },
  Taken: {
    story: Schema.String,
    size: ShotSizeSchema,
    picture: Schema.String,
    run: RunSchema,
  },
  Missed: {
    story: Schema.String,
    size: ShotSizeSchema,
    run: RunSchema,
  },
}).annotate({
  title: 'Shot Event',
  description:
    'What happens as pictures are taken: the Stories to play are known, a picture is saved, or a Story gave none.',
});
export type ShotEvent = typeof ShotEventSchema.Type;

export const ShotSchema = Schema.TaggedUnion({
  Absent: {},
  Waiting: { before: Schema.NullOr(Schema.String) },
  Taken: { url: Schema.String },
  Missed: { reason: Schema.String },
}).annotate({
  title: 'Shot',
  description:
    'The picture of one Story at one size, as it stands now. One that waits to be taken again still has the one before.',
});
export type Shot = typeof ShotSchema.Type;

export const AppShotsSchema = Schema.Struct({
  taking: Schema.Boolean,
  refused: Schema.NullOr(Schema.String),
  stories: Schema.Array(
    Schema.Struct({
      ...NamedStorySchema.fields,
      mobile: ShotSchema,
      desktop: ShotSchema,
    }),
  ),
}).annotate({
  title: 'App Shots',
  description:
    'The pictures of a Fake App as built now: whether more are being taken, why none could be, and each Story with what it has.',
});
export type AppShots = typeof AppShotsSchema.Type;

export const AskedShotsSchema = Schema.Struct({
  story: Schema.NullOr(Schema.String),
  alone: Schema.Boolean,
}).annotate({
  title: 'Asked Shots',
  description:
    'Which pictures to take: of one Story, alone or with every Story after it, or of all of them.',
});
export type AskedShots = typeof AskedShotsSchema.Type;

const HIDDEN_TAB = 'shots-';

export const hiddenTabName = (id: string) => `${HIDDEN_TAB}${id}`;

export const isHiddenTab = (name: string) => name.startsWith(HIDDEN_TAB);

export class ShotsError extends Schema.TaggedError<ShotsError>('ShotsError')(
  'ShotsError',
  { message: Schema.String },
) {}

export const ShotsRpc = RpcGroup.make(
  Rpc.make('SaveShots', {
    payload: {
      url: Schema.String,
      folder: Schema.String,
      sizes: Schema.Array(ShotSizeSchema),
      story: Schema.NullOr(Schema.String),
      atOnce: Schema.NullOr(Schema.Number),
      scale: Schema.NullOr(Schema.Number),
    },
    success: ShotEventSchema,
    error: ShotsError,
    stream: true,
  }),
  Rpc.make('WatchShots', {
    payload: { id: Schema.String },
    success: AppShotsSchema,
    stream: true,
  }),
  Rpc.make('BeginShots', {
    payload: { id: Schema.String, ...AskedShotsSchema.fields },
    error: ShotsError,
  }),
  Rpc.make('EndShots', {
    payload: { id: Schema.String },
    error: ShotsError,
  }),
);
