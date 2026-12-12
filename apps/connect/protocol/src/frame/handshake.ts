import { Schema } from 'effect';

export const FRAME_CONNECT = 'FrameConnect';

export const FRAME_FAILED = 'FrameFailed';

export const FrameConnect = Schema.Struct({
  _tag: Schema.Literal(FRAME_CONNECT),
});
export type FrameConnect = typeof FrameConnect.Type;

export const FrameFailed = Schema.Struct({
  _tag: Schema.Literal(FRAME_FAILED),
  why: Schema.String,
});
export type FrameFailed = typeof FrameFailed.Type;

export const FrameBoot = Schema.Union([FrameConnect, FrameFailed]);
export type FrameBoot = typeof FrameBoot.Type;
