import { Schema } from 'effect';
import { Shape } from './app.ts';

export const FakeNow = Schema.Struct({
  name: Schema.String,
  state: Shape,
  value: Schema.Unknown,
  initial: Schema.Unknown,
  controls: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      description: Schema.optionalKey(Schema.String),
      payload: Shape,
    }),
  ),
});
export type FakeNow = typeof FakeNow.Type;

export const ListedScene = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  depth: Schema.Number,
  parent: Schema.NullOr(Schema.String),
  actor: Schema.String,
  kind: Schema.optionalKey(Schema.Literals(['app', 'isolated'])),
});
export type ListedScene = typeof ListedScene.Type;

export const Report = Schema.Struct({
  id: Schema.String,
  kind: Schema.optionalKey(Schema.Literals(['app', 'isolated'])),
  ok: Schema.Boolean,
  scenes: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      kind: Schema.optionalKey(Schema.Literals(['app', 'isolated'])),
      steps: Schema.Array(
        Schema.Struct({
          label: Schema.String,
          ok: Schema.Boolean,
          reason: Schema.optionalKey(Schema.String),
        }),
      ),
      expect: Schema.Literals(['held', 'failed', 'none', 'skipped']),
    }),
  ),
  failure: Schema.NullOr(
    Schema.Struct({
      scene: Schema.String,
      step: Schema.NullOr(Schema.Number),
      reason: Schema.String,
      address: Schema.NullOr(Schema.String),
    }),
  ),
});
export type Report = typeof Report.Type;

export class ControlRefused extends Schema.TaggedError<ControlRefused>()(
  'ControlRefused',
  { fake: Schema.String, control: Schema.String, reason: Schema.String },
) {}

export class SceneRefused extends Schema.TaggedError<SceneRefused>()(
  'SceneRefused',
  { id: Schema.String, reason: Schema.String },
) {}

export const ControlAsked = Schema.Struct({
  fake: Schema.String,
  control: Schema.String,
  payload: Schema.Unknown,
});
export type ControlAsked = typeof ControlAsked.Type;

export const PossibleMove = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  about: Schema.NullOr(Schema.String),
  actor: Schema.String,
  path: Schema.String,
  steps: Schema.Array(
    Schema.Struct({
      label: Schema.String,
      isGap: Schema.Boolean,
      seconds: Schema.optionalKey(Schema.Number),
      isOnScreen: Schema.optionalKey(Schema.Boolean),
    }),
  ),
});
export type PossibleMove = typeof PossibleMove.Type;

export const MoveAsked = Schema.Struct({
  id: Schema.String,
  speed: Schema.Number,
});
export type MoveAsked = typeof MoveAsked.Type;

export const MoveProgress = Schema.Struct({
  at: Schema.Number,
  total: Schema.Number,
  label: Schema.String,
});
export type MoveProgress = typeof MoveProgress.Type;

export class MoveRefused extends Schema.TaggedError<MoveRefused>()(
  'MoveRefused',
  {
    id: Schema.String,
    at: Schema.NullOr(Schema.Number),
    reason: Schema.String,
  },
) {}

export const PlayAsked = Schema.Struct({ id: Schema.String });
export type PlayAsked = typeof PlayAsked.Type;
