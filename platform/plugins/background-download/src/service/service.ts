import { plugin as pluginFor } from '@kestack/web-platform/plugins';
import { Context, Layer, type Effect, type Option, type Stream } from 'effect';
import type {
  BackgroundDownloadPlugin,
  Download,
  StartRequest,
} from '../contract/index.ts';
import { bridge } from './bridge.ts';
import { DownloadError } from './error.ts';
import type { DownloadSupport } from './support.ts';

export { DownloadError };
export type { Download, DownloadState } from '../contract/index.ts';

const plugin = (): BackgroundDownloadPlugin =>
  pluginFor<BackgroundDownloadPlugin>('BackgroundDownload', {
    web: () =>
      import('./browser/index.ts').then(
        (page) => new page.BackgroundDownloadWeb(),
      ),
  });

export class BackgroundDownload extends Context.Service<
  BackgroundDownload,
  {
    readonly support: Effect.Effect<DownloadSupport>;
    readonly start: (
      request: StartRequest,
    ) => Effect.Effect<Download, DownloadError>;
    readonly get: (id: string) => Effect.Effect<Option.Option<Download>>;
    readonly list: Effect.Effect<ReadonlyArray<Download>>;
    readonly pause: (id: string) => Effect.Effect<void, DownloadError>;
    readonly resume: (id: string) => Effect.Effect<Download, DownloadError>;
    readonly cancel: (id: string) => Effect.Effect<void, DownloadError>;
    readonly remove: (id: string) => Effect.Effect<void>;
    readonly src: (id: string) => Effect.Effect<string, DownloadError>;
    readonly read: (
      id: string,
      offset: number,
      length: number,
    ) => Effect.Effect<
      { readonly bytes: Uint8Array<ArrayBuffer>; readonly eof: boolean },
      DownloadError
    >;
    readonly changes: Stream.Stream<Download>;
  }
>()('@kestack/plugin-background-download') {
  static readonly layer: Layer.Layer<BackgroundDownload> = Layer.sync(
    BackgroundDownload,
    () => bridge(plugin()),
  );
}
