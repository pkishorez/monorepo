import { Schema } from 'effect';

export const DeckEntry = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  description: Schema.String,
  path: Schema.String,
  changedAt: Schema.Number,
  builtAt: Schema.NullOr(Schema.Number),
});

export type DeckEntry = typeof DeckEntry.Type;

export const SourceInfo = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(['window', 'screen']),
  app: Schema.String,
  title: Schema.String,
  thumbnail: Schema.String,
  icon: Schema.NullOr(Schema.String),
});

export type SourceInfo = typeof SourceInfo.Type;

export const Focus = Schema.TaggedUnion({
  Stage: {},
  Control: {},
  Library: {},
  Window: { id: Schema.String, app: Schema.String, title: Schema.String },
  Elsewhere: {},
});

export type Focus = typeof Focus.Type;

export const Permission = Schema.Literals(['granted', 'denied', 'unknown']);

export type Permission = typeof Permission.Type;

const Crop = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  width: Schema.Number,
  height: Schema.Number,
});

export const StageSize = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
});

export type StageSize = typeof StageSize.Type;

export const Frame = Schema.Struct({
  mode: Schema.Literals(['frame', 'window']),
  width: Schema.optional(Schema.NullOr(Schema.Number)),
  height: Schema.optional(Schema.NullOr(Schema.Number)),
  crop: Schema.optional(Schema.NullOr(Crop)),
  zoom: Schema.optional(Schema.NullOr(Schema.Number)),
});

export type Frame = typeof Frame.Type;

export const Watched = Schema.Struct({
  id: Schema.String,
  app: Schema.String,
  title: Schema.String,
  frame: Schema.optional(Frame),
});

export type Watched = typeof Watched.Type;

export const SlideMeta = Schema.Struct({
  title: Schema.String,
  notes: Schema.String,
  steps: Schema.Number,
});

export type SlideMeta = typeof SlideMeta.Type;

export const Showing = Schema.TaggedUnion({
  Slides: {},
  Live: { id: Schema.String },
  Waiting: {},
});

export type Showing = typeof Showing.Type;

export const Signal = Schema.TaggedUnion({
  Hello: {},
  Configured: {
    deck: Schema.NullOr(Schema.String),
    watched: Schema.Array(Watched),
    follow: Schema.Boolean,
    stageSize: StageSize,
    ratio: Schema.Number,
  },
  Stepped: { by: Schema.Literals([1, -1]) },
  Went: { slide: Schema.Number, step: Schema.Number },
  Picked: { id: Schema.NullOr(Schema.String) },
  Reported: {
    slide: Schema.Number,
    step: Schema.Number,
    slides: Schema.Array(SlideMeta),
    showing: Showing,
  },
});

export type Signal = typeof Signal.Type;
