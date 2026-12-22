import { Context, Data } from 'effect';
import type { Effect, Scope, Stream } from 'effect';
import type { BrowserAct } from '../../../rpc/workbench/contract/index.js';

export class ChromiumFailed extends Data.TaggedError('ChromiumFailed')<{
  readonly message: string;
}> {}

export class Chromium extends Context.Service<Chromium, ChromiumCalls>()(
  'Workbench/server/Chromium',
) {}

export interface ChromiumCalls {
  readonly isDownloaded: Effect.Effect<boolean>;
  readonly download: Effect.Effect<string, ChromiumFailed>;
  readonly open: (
    asked: OpenAsked,
  ) => Effect.Effect<OpenPage, ChromiumFailed, Scope.Scope>;
}

export interface OpenAsked {
  readonly program: string;
  readonly profile: string;
  readonly url: string;
}

export interface OpenPage {
  readonly addresses: Stream.Stream<string>;
  readonly lines: Stream.Stream<string>;
  readonly pictures: Stream.Stream<Uint8Array>;
  readonly act: (acts: ReadonlyArray<BrowserAct>) => Effect.Effect<void>;
  readonly screenshot: (asked: {
    readonly isPhone: boolean;
  }) => Effect.Effect<Uint8Array, ChromiumFailed>;
  readonly run: (code: string) => Effect.Effect<string, ChromiumFailed>;
  readonly inspector: Effect.Effect<string, ChromiumFailed>;
  readonly ended: Effect.Effect<void>;
}
