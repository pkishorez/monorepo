import { plugin as pluginFor } from '@kestack/web-platform/capabilities';
import { Context, Layer, type Effect, type Option, type Stream } from 'effect';
import type {
  BackgroundDownloadPlugin,
  Download,
  StartRequest,
} from '../plugin/index.ts';
import { bridge } from './bridge.ts';
import { DownloadError } from './error.ts';
import type { DownloadSupport } from './support.ts';

export { DownloadError };
export type { Download, DownloadState } from '../plugin/index.ts';

/**
 * The raw plugin for where the page runs: native code inside an Android or
 * iOS app, the desktop shell's main process, and the web one (Background
 * Fetch, or a foreground fetch) in a browser, loaded only there.
 */
const plugin = (): BackgroundDownloadPlugin =>
  pluginFor<BackgroundDownloadPlugin>('BackgroundDownload', {
    web: () =>
      import('../web/page/index.ts').then(
        (page) => new page.BackgroundDownloadWeb(),
      ),
  });

/** Large downloads that keep going while the app sleeps, on every platform. */
export class BackgroundDownload extends Context.Service<
  BackgroundDownload,
  {
    /** Whether downloads go on after the app closes: `Background`, or `WhileOpen` and why not. */
    readonly support: Effect.Effect<DownloadSupport>;
    /** Starts a download. Fails with `Exists` when the id is already known. */
    readonly start: (
      request: StartRequest,
    ) => Effect.Effect<Download, DownloadError>;
    readonly get: (id: string) => Effect.Effect<Option.Option<Download>>;
    readonly list: Effect.Effect<ReadonlyArray<Download>>;
    /** Stops a running download. A finished one is left as it is; an unknown id fails with `NotFound`. */
    readonly cancel: (id: string) => Effect.Effect<void, DownloadError>;
    /** Forgets the download and deletes its file. */
    readonly remove: (id: string) => Effect.Effect<void>;
    /**
     * A URL the page can use in `<a>`, `<video>` or `fetch` for a `done`
     * download. Where the platform has no URL the page can load (an iOS app
     * that loads a live site), it reads the whole file into memory and gives
     * a `blob:` URL, revoked by the next `src` or `remove` of that id.
     */
    readonly src: (id: string) => Effect.Effect<string, DownloadError>;
    /** Every state and progress change, from any source. */
    readonly changes: Stream.Stream<Download>;
  }
>()('@kestack/capability-background-download') {
  static readonly layer: Layer.Layer<BackgroundDownload> = Layer.sync(
    BackgroundDownload,
    () => bridge(plugin()),
  );
}
