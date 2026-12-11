import { Schema } from 'effect';
import { FrameDrawn, FrameFailed, FrameOpening } from './page.js';
import { PhoneAnswered, PhoneAsked, PhoneTold } from './phone.js';
import { FrameFills, FrameInsets, FrameInsetsAsked } from './space.js';

export const FrameSaid = Schema.Union([
  FrameOpening,
  FrameDrawn,
  FrameFailed,
  FrameInsetsAsked,
  FrameFills,
  PhoneAsked,
]);
export type FrameSaid = typeof FrameSaid.Type;

export const FrameTold = Schema.Union([FrameInsets, PhoneAnswered, PhoneTold]);
export type FrameTold = typeof FrameTold.Type;
