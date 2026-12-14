import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  InstalledPage,
  SettingsPlace,
  SharedLink,
} from '@kestack/connect-host-contract';

export class Frames extends Context.Service<
  Frames,
  {
    readonly events: (at: FrameAt) => Stream.Stream<FrameEvent>;
    readonly showInstalled: (
      at: FrameAt,
      installed: Stream.Stream<InstalledPage | null>,
    ) => Effect.Effect<void>;
    readonly showLinks: (
      at: FrameAt,
      links: Stream.Stream<ReadonlyArray<SharedLink>>,
    ) => Effect.Effect<void>;
    readonly showVersion: (
      at: FrameAt,
      version: Stream.Stream<string | null>,
    ) => Effect.Effect<void>;
  }
>()('Device/service/Frames') {}

export type FrameEvent =
  | { readonly _tag: 'Connected' }
  | { readonly _tag: 'Ready' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Fills'; readonly fills: boolean }
  | { readonly _tag: 'SettingsAsked'; readonly place: SettingsPlace }
  | { readonly _tag: 'CheckAsked' }
  | { readonly _tag: 'UpdateAsked' }
  | { readonly _tag: 'LinkTaken'; readonly id: string };

export interface FrameMark {
  readonly 'data-app-frame': `${FrameAt['plugin']}/${FrameAt['account']}`;
}

export interface FrameAt {
  readonly plugin: string;
  readonly account: string;
}

export type { InstalledPage, SharedLink };
