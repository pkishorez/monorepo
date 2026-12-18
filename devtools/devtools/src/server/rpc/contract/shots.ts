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
);
