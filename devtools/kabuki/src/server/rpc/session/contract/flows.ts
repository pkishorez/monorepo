import { Schema } from 'effect';

const Words = Schema.Array(Schema.String);

const ListedAct = Schema.Struct({
  label: Schema.String,
  by: Schema.Literals(['person', 'outside', 'time']),
  seconds: Schema.optionalKey(Schema.Number),
});

export const ListedFlows = Schema.Struct({
  flows: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      kind: Schema.Literals(['group', 'flow']),
      name: Schema.String,
      about: Schema.NullOr(Schema.String),
      depth: Schema.Number,
      parent: Schema.NullOr(Schema.String),
      story: Words,
    }),
  ),
  openings: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      at: Schema.String,
      gives: Words,
      do: Schema.Array(ListedAct),
    }),
  ),
  steps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      from: Schema.String,
      to: Schema.String,
      needs: Words,
      gives: Words,
      ends: Words,
      unless: Words,
      do: Schema.Array(ListedAct),
    }),
  ),
});
export type ListedFlows = typeof ListedFlows.Type;

export const FlowSpeed = Schema.Union([
  Schema.Literal('instant'),
  Schema.Number,
]);
export type FlowSpeed = typeof FlowSpeed.Type;

export const FlowAsked = Schema.Struct({ story: Words, speed: FlowSpeed });
export type FlowAsked = typeof FlowAsked.Type;

export const FlowReport = Schema.Struct({
  ok: Schema.Boolean,
  steps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      ok: Schema.Boolean,
      from: Schema.NullOr(Schema.Number),
      to: Schema.NullOr(Schema.Number),
    }),
  ),
  failure: Schema.NullOr(
    Schema.Struct({
      step: Schema.Number,
      act: Schema.NullOr(Schema.Number),
      reason: Schema.String,
    }),
  ),
});
export type FlowReport = typeof FlowReport.Type;

export const FlowAt = Schema.Struct({
  step: Schema.Number,
  act: Schema.NullOr(Schema.Number),
  at: Schema.Number,
});
export type FlowAt = typeof FlowAt.Type;

export const FlowNews = Schema.Union([
  Schema.TaggedStruct('At', { at: FlowAt }),
  Schema.TaggedStruct('Ended', { report: FlowReport }),
]);
export type FlowNews = typeof FlowNews.Type;

export const FlowSpeedAsked = Schema.Struct({ speed: Schema.Number });
export type FlowSpeedAsked = typeof FlowSpeedAsked.Type;

export class FlowRefused extends Schema.TaggedError<FlowRefused>()(
  'FlowRefused',
  { reason: Schema.String },
) {}
