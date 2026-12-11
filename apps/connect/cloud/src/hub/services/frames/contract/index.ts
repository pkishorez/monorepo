import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  FrameInsets,
  FrameInsetsAsked,
  FrameSaid,
  FrameTold,
} from '@kestack/connect-protocol/frame';

export class Frames extends Context.Service<
  Frames,
  {
    readonly heard: (at: FrameAt) => Stream.Stream<Heard>;
    readonly tell: (at: FrameAt, told: Told) => Effect.Effect<void>;
  }
>()('Device/service/Frames') {}

export interface FrameMark {
  readonly 'data-app-frame': `${FrameAt['plugin']}/${FrameAt['account']}`;
}

export interface FrameAt {
  readonly plugin: string;
  readonly account: string;
}

export type Heard = Exclude<FrameSaid, FrameInsetsAsked>;

export type Told = Exclude<FrameTold, FrameInsets>;
