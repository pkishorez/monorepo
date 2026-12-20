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
);
