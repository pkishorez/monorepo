import { Schema } from 'effect';
import { FlowSound } from './heard.ts';

const Words = Schema.Array(Schema.String);

export const ListedFlows = Schema.Struct({
  flows: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      kind: Schema.Literals(['group', 'flow', 'states']),
      name: Schema.String,
      depth: Schema.Number,
      parent: Schema.NullOr(Schema.String),
      story: Words,
      states: Schema.optionalKey(Words),
      isHappy: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  openings: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      starts: Schema.optionalKey(Schema.NullOr(Schema.String)),
      at: Schema.String,
      gives: Words,
      do: Words,
    }),
  ),
  steps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      about: Schema.NullOr(Schema.String),
      from: Schema.String,
      to: Schema.String,
      needs: Words,
      gives: Words,
      ends: Words,
      unless: Words,
      do: Words,
      waits: Schema.optionalKey(Schema.Array(Schema.Number)),
    }),
  ),
});
export type ListedFlows = typeof ListedFlows.Type;

export const FlowSpeed = Schema.Union([
  Schema.Literal('instant'),
  Schema.Number,
]);
export type FlowSpeed = typeof FlowSpeed.Type;

export const FlowPlace = Schema.Struct({
  step: Schema.Number,
  act: Schema.Number,
});
export type FlowPlace = typeof FlowPlace.Type;

export const FlowAsked = Schema.Struct({
  story: Words,
  speed: FlowSpeed,
  from: Schema.optionalKey(Schema.Number),
  fromAct: Schema.optionalKey(Schema.Number),
  until: Schema.optionalKey(FlowPlace),
});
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
  isDone: Schema.optionalKey(Schema.Literal(true)),
  isSettingUp: Schema.optionalKey(Schema.Literal(true)),
});
export type FlowAt = typeof FlowAt.Type;

export const hasReached = (
  { step, act }: Pick<FlowAt, 'step' | 'act'>,
  place: FlowPlace,
): boolean =>
  step > place.step || (step === place.step && (act ?? Infinity) >= place.act);

export const FlowNews = Schema.Union([
  Schema.TaggedStruct('At', { at: FlowAt }),
  Schema.TaggedStruct('Heard', { sound: FlowSound, tune: Schema.Number }),
  Schema.TaggedStruct('Ended', { report: FlowReport }),
]);
export type FlowNews = typeof FlowNews.Type;

export const FlowSpeedAsked = Schema.Struct({
  speed: Schema.Number,
  until: Schema.optionalKey(FlowPlace),
});
export type FlowSpeedAsked = typeof FlowSpeedAsked.Type;

export const FlowSoundAsked = Schema.Struct({ isOn: Schema.Boolean });
export type FlowSoundAsked = typeof FlowSoundAsked.Type;

export class FlowRefused extends Schema.TaggedError<FlowRefused>()(
  'FlowRefused',
  { reason: Schema.String },
) {}
