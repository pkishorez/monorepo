import { Schema } from 'effect';

export const FrameOpening = Schema.TaggedStruct('FrameOpening', {});
export type FrameOpening = typeof FrameOpening.Type;

export const FrameDrawn = Schema.TaggedStruct('FrameDrawn', {});
export type FrameDrawn = typeof FrameDrawn.Type;

export const FrameFailed = Schema.TaggedStruct('FrameFailed', {
  why: Schema.String,
});
export type FrameFailed = typeof FrameFailed.Type;
