import { Schema } from 'effect';

export const Link = Schema.Struct({
  status: Schema.Literals([
    'Off',
    'Looking',
    'Connected',
    'Unreachable',
    'Refused',
    'Taken',
    'TakenOver',
    'SwitchedOff',
  ]),
  name: Schema.NullOr(Schema.String),
  devtools: Schema.NullOr(Schema.String),
  url: Schema.NullOr(Schema.String),
  reason: Schema.NullOr(Schema.String),
});
export type Link = typeof Link.Type;

export const EvaluateAsked = Schema.Struct({ code: Schema.String });
export type EvaluateAsked = typeof EvaluateAsked.Type;

export const Evaluated = Schema.Union([
  Schema.Struct({ value: Schema.Unknown }),
  Schema.Struct({
    error: Schema.Struct({
      message: Schema.String,
      stack: Schema.optionalKey(Schema.String),
    }),
  }),
]);
export type Evaluated = typeof Evaluated.Type;

export const Picked = Schema.Struct({ address: Schema.NullOr(Schema.String) });
export type Picked = typeof Picked.Type;

export const RenameAsked = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
});
export type RenameAsked = typeof RenameAsked.Type;

export const DialAsked = Schema.Struct({
  url: Schema.optionalKey(Schema.String),
  token: Schema.optionalKey(Schema.String),
});
export type DialAsked = typeof DialAsked.Type;
