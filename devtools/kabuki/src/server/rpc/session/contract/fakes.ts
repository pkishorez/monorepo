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

export class ControlRefused extends Schema.TaggedError<ControlRefused>()(
  'ControlRefused',
  { fake: Schema.String, control: Schema.String, reason: Schema.String },
) {}

export const ControlAsked = Schema.Struct({
  fake: Schema.String,
  control: Schema.String,
  payload: Schema.Unknown,
});
export type ControlAsked = typeof ControlAsked.Type;
