import { Context } from 'effect';
import type { Stream } from 'effect';
import type { SettingsPlace } from '@kestack/connect-protocol/frame';

export class Frames extends Context.Service<
  Frames,
  {
    readonly events: (at: FrameAt) => Stream.Stream<FrameEvent>;
  }
>()('Device/service/Frames') {}

export type FrameEvent =
  | { readonly _tag: 'Connected' }
  | { readonly _tag: 'Ready' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Fills'; readonly fills: boolean }
  | { readonly _tag: 'Updated'; readonly url: string }
  | { readonly _tag: 'SettingsAsked'; readonly place: SettingsPlace };

export interface FrameMark {
  readonly 'data-app-frame': `${FrameAt['plugin']}/${FrameAt['account']}`;
}

export interface FrameAt {
  readonly plugin: string;
  readonly account: string;
}
