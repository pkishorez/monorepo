import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const sizes = ['mobile', 'desktop'] as const;

export const ShotSizeSchema = Schema.Literals(sizes);
export type ShotSize = typeof ShotSizeSchema.Type;

export const RunSchema = Schema.Struct({
  steps: Schema.Array(
    Schema.Struct({
      scene: Schema.String,
      label: Schema.String,
      ok: Schema.Boolean,
      reason: Schema.NullOr(Schema.String),
    }),
  ),
  failure: Schema.NullOr(Schema.String),
}).annotate({
  title: 'Run',
  description:
    'What playing one Scene said: every step on the way to it and whether it worked, and why it failed, if it did.',
});
export type Run = typeof RunSchema.Type;

export const NamedSceneSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  depth: Schema.Number,
  kind: Schema.optionalKey(Schema.Literals(['app', 'isolated'])),
});
export type NamedScene = typeof NamedSceneSchema.Type;

export const ShotEventSchema = Schema.TaggedUnion({
  Listed: { scenes: Schema.Array(NamedSceneSchema) },
  Taken: {
    scene: Schema.String,
    size: ShotSizeSchema,
    picture: Schema.String,
    run: RunSchema,
  },
  Missed: {
    scene: Schema.String,
    size: ShotSizeSchema,
    run: RunSchema,
  },
}).annotate({
  title: 'Shot Event',
  description:
    'What happens as pictures are taken: the Scenes to play are known, a picture is saved, or a Scene gave none.',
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
    'The picture of one Scene at one size, as it stands now. One that waits to be taken again still has the one before.',
});
export type Shot = typeof ShotSchema.Type;

export const AppShotsSchema = Schema.Struct({
  taking: Schema.Boolean,
  refused: Schema.NullOr(Schema.String),
  scenes: Schema.Array(
    Schema.Struct({
      ...NamedSceneSchema.fields,
      mobile: ShotSchema,
      desktop: ShotSchema,
    }),
  ),
}).annotate({
  title: 'App Shots',
  description:
    'The pictures of a Fake App as built now: whether more are being taken, why none could be, and each Scene with what it has.',
});
export type AppShots = typeof AppShotsSchema.Type;

export const AskedShotsSchema = Schema.Struct({
  scene: Schema.NullOr(Schema.String),
  alone: Schema.Boolean,
}).annotate({
  title: 'Asked Shots',
  description:
    'Which pictures to take: of one Scene, alone or with every Scene after it, or of all of them.',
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
      scene: Schema.NullOr(Schema.String),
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
