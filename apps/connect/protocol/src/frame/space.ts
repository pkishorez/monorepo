import { Schema } from 'effect';

export const FrameInsets = Schema.Struct({
  _tag: Schema.Literal('FrameInsets'),
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});
export type FrameInsets = typeof FrameInsets.Type;

export const FrameFills = Schema.TaggedStruct('FrameFills', {
  fills: Schema.Boolean,
});
export type FrameFills = typeof FrameFills.Type;

export const FrameInsetsAsked = Schema.Struct({
  _tag: Schema.Literal('FrameInsetsAsked'),
});
export type FrameInsetsAsked = typeof FrameInsetsAsked.Type;
