import { Context, Data } from 'effect';
import type { Effect, Scope, Stream } from 'effect';
import type {
  BrowserAct,
  BrowserKind,
} from '../../../rpc/workbench/contract/index.js';

export { JOIN_PAGE } from './join.js';

export class PlaywrightFailed extends Data.TaggedError('PlaywrightFailed')<{
  readonly message: string;
}> {}

export class Playwright extends Context.Service<Playwright, PlaywrightCalls>()(
  'Workbench/server/Playwright',
) {}

export interface PlaywrightCalls {
  readonly isDownloaded: (kind: BrowserKind) => Effect.Effect<boolean>;
  readonly download: (
    kind: BrowserKind,
  ) => Effect.Effect<string, PlaywrightFailed>;
  readonly open: (
    asked: OpenAsked,
  ) => Effect.Effect<OpenPage, PlaywrightFailed, Scope.Scope>;
}

export interface PageAt {
  readonly engine: 'chromium' | 'webkit';
  readonly endpoint: string;
  readonly window: string;
}

export interface OpenAsked {
  readonly kind: BrowserKind;
  readonly program: string;
  readonly profile: string | null;
  readonly url: string;
}

export interface OpenPage {
  readonly addresses: Stream.Stream<string>;
  readonly lines: Stream.Stream<string>;
  readonly pictures: Stream.Stream<Uint8Array>;
  readonly act: (acts: ReadonlyArray<BrowserAct>) => Effect.Effect<void>;
  readonly screenshot: (asked: {
    readonly isPhone: boolean;
  }) => Effect.Effect<Uint8Array, PlaywrightFailed>;
  readonly run: (code: string) => Effect.Effect<string, PlaywrightFailed>;
  readonly at: PageAt;
  readonly inspector: Effect.Effect<string, PlaywrightFailed>;
  readonly ended: Effect.Effect<void>;
}
